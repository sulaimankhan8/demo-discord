package com.demodiscord.app.mesh;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.UnrecoverableKeyException;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The offline mesh's storage key (docs/10 C7). A random 32-byte key the web side uses to seal
 * the keys it keeps in IndexedDB and localStorage. The key itself is stored wrapped by an AES key
 * that lives in the Android Keystore and never leaves it, so copying the app's files isn't
 * enough to read the mesh keys. Deleting it (panic wipe) makes everything sealed with it
 * unreadable at once.
 */
final class SecureKeyStore {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String ALIAS = "mesh-storage-wrap";
    private static final String PREFS = "mesh_secure";
    private static final String ENTRY = "storage_key";
    private static final int IV_BYTES = 12;

    private SecureKeyStore() {}

    /** The storage key, and whether an old one had to be thrown away to make it. */
    static final class Result {
        final byte[] key;
        /** True if a saved key couldn't be unlocked and a new one was made: anything sealed
         *  with the old one is unreadable now. */
        final boolean reset;

        Result(byte[] key, boolean reset) {
            this.key = key;
            this.reset = reset;
        }
    }

    /**
     * Returns the storage key, making one the first time. If the saved key can't be unlocked
     * (its Keystore key is gone, e.g. the app's files were restored from a backup onto a phone
     * whose Keystore never had that key, or the Keystore was reset), the old key is useless
     * forever, so it's replaced with a new one instead of failing on every start (docs/15).
     */
    static synchronized Result getOrCreate(Context context) throws Exception {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String stored = prefs.getString(ENTRY, null);
        if (stored != null) {
            // The saved key came back without its Keystore key (a restore): it can never be opened.
            if (!hasWrappingKey()) return replace(prefs);
            try {
                return new Result(unwrap(wrappingKey(), Base64.decode(stored, Base64.NO_WRAP)), false);
            } catch (AEADBadTagException | KeyPermanentlyInvalidatedException | UnrecoverableKeyException e) {
                // Definitely the wrong or a dead key. Anything else (a busy Keystore) is thrown, so
                // the next start tries again instead of throwing a good key away.
                return replace(prefs);
            }
        }
        return new Result(create(prefs), false);
    }

    private static Result replace(SharedPreferences prefs) throws Exception {
        prefs.edit().remove(ENTRY).commit();
        deleteWrappingKey();
        return new Result(create(prefs), true);
    }

    private static boolean hasWrappingKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE);
        ks.load(null);
        return ks.containsAlias(ALIAS);
    }

    private static byte[] unwrap(SecretKey wrap, byte[] blob) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, wrap, new GCMParameterSpec(128, blob, 0, IV_BYTES));
        return cipher.doFinal(blob, IV_BYTES, blob.length - IV_BYTES);
    }

    private static byte[] create(SharedPreferences prefs) throws Exception {
        SecretKey wrap = wrappingKey();
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, wrap);
        byte[] iv = cipher.getIV();
        byte[] sealed = cipher.doFinal(key);
        byte[] blob = new byte[iv.length + sealed.length];
        System.arraycopy(iv, 0, blob, 0, iv.length);
        System.arraycopy(sealed, 0, blob, iv.length, sealed.length);
        prefs.edit().putString(ENTRY, Base64.encodeToString(blob, Base64.NO_WRAP)).commit();
        return key;
    }

    private static void deleteWrappingKey() {
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE);
            ks.load(null);
            if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
        } catch (Exception ignored) {
            // A broken entry is replaced the next time wrappingKey() runs.
        }
    }

    /** Forgets the storage key and its wrapping key (panic wipe). */
    static synchronized void delete(Context context) throws Exception {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(ENTRY).apply();
        KeyStore ks = KeyStore.getInstance(KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
    }

    private static SecretKey wrappingKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(ALIAS)) {
            KeyStore.Entry entry = ks.getEntry(ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            ks.deleteEntry(ALIAS); // not a usable key: make a new one below
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(
            new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return generator.generateKey();
    }
}
