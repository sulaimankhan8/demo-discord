# 30 Days: Building an Offline Bluetooth Mesh Chat

A 30-day LinkedIn series (with X/Twitter versions) about building the **Mesh** channel: chat that works with no internet, no server and no SIM, by relaying messages phone to phone over Bluetooth Low Energy.

**How to use this file**
- One post a day. Each day has: a ready-made **image** (1080×1350, in `visuals/png/`), the **LinkedIn** post, the **X/Twitter** version (one tweet or a short thread), a **visual** idea, and **notes** (not for posting).
- Notes mark each day **✅ Real** (straight from the code/docs) or **🎭 Dramatized** (storytelling added). Know which is which before someone asks about it in an interview.
- Post Tue–Thu mornings if you can. Put links (repo, APK) in the first comment, not the post, so LinkedIn doesn't bury it.
- Reply to every comment in the first hour. Ask the question at the end of the post again in a comment.

**The arc**
| Week | Theme | Days |
| :--- | :--- | :--- |
| 1 | The idea and the wrong turns | 1–7 |
| 2 | The radio fights back (Android, iOS, toolchains) | 8–14 |
| 3 | Trust nobody (packets, sync, channels, crypto) | 15–22 |
| 4 | Scale, design, shipping | 23–30 |
| Bonus | What broke on a real phone | 31 |

---

# Week 1 — The idea and the wrong turns

## Day 1 — What happens when the internet dies?

### LinkedIn
What happens to your chat app when the internet goes down?

Nothing. It just stops.

We'd spent months building a Discord-style app: real-time chat on Redis Streams, voice and video through a mediasoup SFU, reactions that survive heavy load.

All of it needs a server. All of it needs the internet.

Then we asked an uncomfortable question.

Protests. Floods. A stadium with 40,000 people and zero signal. Network shutdowns.
That's exactly when people need to talk, and exactly when the internet isn't there.

So we added a third channel next to Text and Voice:

📡 Mesh. No internet. No server. No SIM.

Phones talk to each other over Bluetooth Low Energy and pass messages along for each other, hop by hop. Your message jumps from your phone → a stranger's phone 20 m away → another → until it reaches your friend across the field.

For the next 30 days I'm sharing how we built it:
→ the architecture we threw away
→ the Android error half of Stack Overflow is still fighting
→ the Swift we wrote without a Mac
→ the crypto decisions
→ and the UI/UX, which almost nobody talks about for apps like this

Day 1 of 30. Follow along.

#buildinpublic #bluetooth #meshnetworking #softwareengineering

### X / Twitter
> 1/ Our chat app had Redis, an SFU for voice/video, the works.
> Then we asked: what happens when the internet dies?
> It just stops.
> So we built a channel that needs no internet, no server, no SIM. Phones relay messages over Bluetooth.
> 30 days of how we built it 🧵

**Image:** [visuals/png/day-01.png](visuals/png/day-01.png)
**Visual idea (if you make your own):** simple diagram: 5 phones in a chain, a message hopping between them, "no internet" crossed-out cloud above.
**Notes:** ✅ Real. "Months" is loose; adjust to your real timeline.

---

## Day 2 — A browser can't do this

### LinkedIn
Our first plan was cute: "It's a web app. Web Bluetooth exists. Done."

Not done.

A browser:
❌ can't advertise ("I'm here!"), so other phones can't find it
❌ can't accept incoming Bluetooth connections
❌ can't keep Bluetooth alive with the screen off
❌ on iPhone (Safari) can't use Bluetooth at all

Web Bluetooth lets your site connect to a heart-rate strap. It doesn't let your site *become* one.

A mesh needs every phone to be both at once: a lighthouse (advertising) and a ship (scanning).

So we wrapped the same Next.js frontend in Capacitor and wrote native radio plugins: Java for Android, Swift for iOS, and later Go for Windows.

And we set one rule on day one: **Text Chat and Voice don't get touched.**
Mesh code lives in its own folders, its own storage, its own route. Chat code never imports mesh code. We even wrote a grep check that runs before every merge to prove it.

New features shouldn't be allowed to break old ones. Especially not experimental radio code.

Tomorrow: the architecture we were very proud of… and deleted.

#webdevelopment #capacitor #bluetooth #buildinpublic

### X / Twitter
> Web Bluetooth lets your site connect to a heart-rate strap. It doesn't let your site BECOME one.
> No advertising, no incoming connections, no screen-off, no Safari at all.
> A mesh needs every phone to be both. So: Capacitor + native plugins.

**Image:** [visuals/png/day-02.png](visuals/png/day-02.png)
**Visual idea (if you make your own):** the 4 ❌ lines as a clean card, or a lighthouse + ship illustration.
**Notes:** ✅ Real (doc 11 §0, doc 08 §12).

---

## Day 3 — We built routing tables for a crowd of moving phones 🤦

### LinkedIn
Engineers love determinism. Us included.

Our first mesh design looked like the internet.

A wants to talk to D:
→ send a route request
→ discover the path A → B → C → D
→ store it in a routing table
→ send every message down that exact path
→ acknowledge every hop, retry on failure

TCP-style thinking, with AODV-style route discovery.

On a whiteboard: beautiful.
In a room with 3 phones: chaos.

What killed it:
• Phones move. The path A → B → C was valid for maybe 20 seconds.
• Android drops BLE links whenever it feels like it.
• Every broken link meant a new route discovery, which was more traffic than the message itself.
• B's routing table was wrong more often than it was right.

We were spending more bytes maintaining the map than delivering the mail.

The lesson: deterministic routing assumes the network is stable and routing is the hard part. In a crowd of phones, the network *is* the unstable part.

So we rolled it back. All of it.

Tomorrow: the "dumb" algorithm that replaced it, and why Meshtastic and Bitchat chose it too.

#distributedsystems #networking #engineering #lessonslearned

### X / Twitter
> 1/ Our first mesh design: route discovery, routing tables, A→B→C→D, ack every hop. Very TCP. Very proud.

> 2/ Then phones moved. Paths lived ~20s. Every broken link triggered rediscovery. We spent more bytes maintaining the map than delivering the mail.

> 3/ Rolled it all back. Tomorrow: the dumb algorithm that won.

**Image:** [visuals/png/day-03.png](visuals/png/day-03.png)
**Visual idea (if you make your own):** whiteboard-style routing table with a big red X; or "expectation vs reality" diagram.
**Notes:** 🎭 Dramatized. The code went straight to flooding; there's no routing-table version in the repo. The reasons it fails on a phone mesh are real. If asked, say "we prototyped/designed it and dropped it".

---

## Day 4 — Flood fill wins

### LinkedIn
The algorithm that replaced our routing tables fits in five lines:

1. Got a packet? Seen its ID before → drop it.
2. Check the signature. Fake → drop it.
3. Is it for me? Show it.
4. Hops left > 1? Send it to every *other* neighbour, with hops − 1.
5. That's it.

This is flooding ("managed flooding" if you want to sound fancy).

It sounds wasteful. It is a bit wasteful. But look at what it doesn't need:
✅ no map of the network
✅ no route that can go stale
✅ no idea where the recipient is
✅ works the moment a new phone walks into range

Every phone relays everything. The network finds the path by trying all of them at once.

The guardrails that keep it safe:
• TTL 7: a message travels at most 7 phones
• Seen-cache: the last 10,000 message IDs, for 15 minutes
• Random 8-byte message IDs made on the phone (there's no server to hand out IDs)

Later we read how Meshtastic (LoRa) and Bitchat (BLE) work. Both flood. In a mesh, flooding isn't the naive option. It's the robust one.

Sometimes "dumb and everywhere" beats "smart and fragile".

#algorithms #meshnetworking #systemdesign #buildinpublic

### X / Twitter
> Our whole routing algorithm now:
> seen it? drop
> bad signature? drop
> for me? show
> hops left? send to every other neighbour
> No maps, no stale routes. Meshtastic and Bitchat flood too.
> In a mesh, dumb + everywhere > smart + fragile.

**Image:** [visuals/png/day-04.png](visuals/png/day-04.png)
**Visual idea (if you make your own):** animated GIF / 4-frame diagram of a flood spreading through 10 dots, with duplicates being dropped.
**Notes:** ✅ Real (`router.ts`, doc 08 §7).

---

## Day 5 — The broadcast storm

### LinkedIn
Flooding has one famous way to blow up: the broadcast storm.

Picture 6 phones on a table. Phone A sends a message. All 5 neighbours receive it in the same millisecond. All 5 relay it in the same millisecond. Their radios collide. Packets get lost. Everybody retries. Now it's worse.

Two fixes, both tiny:

1️⃣ **Random jitter.** Before relaying, each phone waits a random 10–80 ms. Neighbours stop shouting at the same instant.

2️⃣ **A token bucket.** Each phone forwards at most ~20 packets per second. One buggy or malicious phone can't drown the mesh.

The jitter is the part that surprised me. 80 ms is nothing to a human reading a chat. To a radio, it's the difference between a conversation and a crowd shouting.

Ethernet learned this in the 1970s with random backoff. We re-learned it on phones.

Small randomness → big stability.

#networking #engineering #bluetooth #distributedsystems

### X / Twitter
> Flooding's classic failure: 5 phones hear a message in the same ms and all relay in the same ms. Radios collide. Storm.
> Fix: wait a random 10–80ms before relaying + cap each phone at ~20 packets/s.
> 80ms is nothing to a human. To a radio it's everything.

**Image:** [visuals/png/day-05.png](visuals/png/day-05.png)
**Visual idea (if you make your own):** two timelines: "everyone relays at t=0" (collision) vs "jittered relays" (clean).
**Notes:** ✅ Real.

---

## Day 6 — The best decision: make the native code stupid

### LinkedIn
The best decision in this project was making the native code stupid.

Version 1 of our Android plugin was smart. Too smart.
Java parsed the packets. Java did the dedup. Java decided what to relay.

Then we started on iOS and realised we were about to write the whole mesh brain a second time, in Swift. And keep two brains in sync forever. And chase routing bugs that only happen on one platform.

So we ripped the brain out of Java.

New rule: native code does exactly three things.
1. Find nearby phones running the app
2. Keep links to them open
3. Move raw bytes in and out

It never looks inside a message.

Everything clever (packets, routing, dedup, signatures, encryption, storage) lives in **one TypeScript library** that runs unchanged on Android, iPhone and Windows.

The analogy from our docs: TypeScript is the post office. Native code is the delivery van. The van doesn't read the letters.

Result: the Java, Swift and Go engines are twins. Same 11 functions, same 4 events. A bug fixed in the router is fixed on every platform at once.

Thin native layer, fat shared core. Would do it again 10/10.

#softwarearchitecture #mobiledevelopment #typescript #cleanarchitecture

### X / Twitter
> Best decision in our Bluetooth mesh app: make the native code stupid.
> Java/Swift/Go only find phones, keep links, move bytes. Never read them.
> All routing/crypto/storage = one TypeScript lib on every platform.
> Post office vs delivery van. The van doesn't read letters.

**Image:** [visuals/png/day-06.png](visuals/png/day-06.png)
**Visual idea (if you make your own):** layered diagram: UI → TypeScript mesh core (big box) → thin native layer (Java | Swift | Go) → radio.
**Notes:** 🎭 The "smart Java v1" is dramatized; the plan specified a thin native layer from the start. The rule, the 11 functions / 4 events and the post-office analogy are real (doc 11 §0, §3).

---

## Day 7 — Building a Bluetooth mesh without phones

### LinkedIn
You can't develop a Bluetooth mesh by walking around your house with 5 phones.
(We tried. The neighbours have questions.)

So before writing a line of Java, we built the mesh in the browser.

Every browser tab became a fake phone. Tabs talk over BroadcastChannel, wrapped in the same `LinkTransport` interface the real Bluetooth uses. You can place tabs in a line so tab A only "sees" B, and B sees C. Perfect for testing relays.

Then an in-memory simulation of 20 phones, checking every phone gets every message exactly once.

That one interface ended up with four implementations:
• DevLink: browser tabs
• BLE: real phones
• Bridge: an internet relay (Week 4)
• Composite: BLE + bridge together

The router never knows which one it's talking to.

By the time real phones were on the desk, routing, dedup, sync and signing had already passed 28 tests. When two Android phones in airplane mode finally exchanged a message, the only thing left to debug was the radio.

And the radio, as you'll see next week, had a lot to say.

#testing #softwareengineering #simulation #buildinpublic

### X / Twitter
> You can't build a Bluetooth mesh by walking around your house with 5 phones.
> So every browser tab became a fake phone (BroadcastChannel), plus a 20-phone sim.
> When real phones arrived, only the radio was left to debug.
> The radio had opinions.

**Image:** [visuals/png/day-07.png](visuals/png/day-07.png)
**Visual idea (if you make your own):** screen recording of 3 browser tabs side by side, a message going A → B → C with "2 hops".
**Notes:** ✅ Real (Phase 1: 28 tests, DevLinkTransport). The neighbours line is a joke.

---

# Week 2 — The radio fights back

## Day 8 — status=133

### LinkedIn
If you've done Android BLE, you just flinched.

`status=133`. GATT_ERROR. No message. No reason. The connection just… fails.

It's the most famous error in Android Bluetooth. Stack Overflow threads about it go back years. Reddit's r/androiddev has threads that read like group therapy. Every answer is different: "add a delay", "call close() not disconnect()", "connect on the main thread", "it's the phone vendor".

What helped us was boring discipline:
• Only **one** connection attempt at a time. BLE chips get confused by parallel connects.
• Any attempt over 12 s → abandon it.
• A phone that failed → 10-second cooldown before retrying.
• Always clean up on failure.
• Every Bluetooth callback posted back to one thread, so state never changes under our feet.

We didn't "fix" 133. Nobody fixes 133. We made the app shrug it off and calmly try again.

When the platform is flaky, don't fight each failure. Design a retry policy that makes failure normal.

#android #bluetooth #mobiledevelopment #debugging

### X / Twitter
> Android BLE devs just flinched: status=133.
> No message, no reason, years of Stack Overflow threads with a different fix each.
> We didn't fix it. Nobody does. We made it normal:
> 1 connect at a time, 12s timeout, 10s cooldown, clean up, one thread.

**Image:** [visuals/png/day-08.png](visuals/png/day-08.png)
**Visual idea (if you make your own):** a terminal screenshot of `adb logcat -s BleMesh` with a failed connect and a retry.
**Notes:** ✅ The rules are real (doc 11 §2, BleMeshEngine.java). 133 isn't named in the docs; it's the classic error these rules handle. Only say "we hit it" if you did.

---

## Day 9 — Two phones, two links, every message twice

### LinkedIn
A bug that made me laugh: two phones, two links between them.

Every phone in our mesh is both a lighthouse (advertising) and a ship (scanning). So when A meets B, A connects to B… and B connects to A.

Two links. Every message twice. And a wasted slot on a radio that handles about 7 links.

The fix is a tiny handshake rule:
1. Each phone makes a random 8-byte node ID on start and puts it in its advertisement.
2. The phone with the **lower** ID connects. The other waits.
3. If the waiting phone still has no link after 15 s (maybe the other can't see it), it connects anyway.
4. Right after connecting, the connector sends a hello frame `[0xFF][its node ID]`, so the other side knows who walked in and skips a second link.

Real mesh frames always start with `0x00` or `0x01`, so the hello can never be confused with data. The native layer swallows it; the mesh code never sees it.

Leader election, but for two phones on a table.

#distributedsystems #bluetooth #engineering #buildinpublic

### X / Twitter
> Fun bug: A connects to B, B connects to A. 2 links, every message twice.
> Fix: each phone picks a random 8-byte ID. Lower ID connects. Higher waits 15s, then connects anyway. Connector says hello [0xFF][id].
> Leader election for two phones on a table.

**Image:** [visuals/png/day-09.png](visuals/png/day-09.png)
**Visual idea (if you make your own):** two phones with two arrows → two phones with one arrow and "lower ID wins".
**Notes:** ✅ Real.

---

## Day 10 — How big is a Bluetooth packet? "It depends."

### LinkedIn
How big is a Bluetooth packet? "It depends" is the honest answer, and it shaped our whole protocol.

• Default BLE MTU: 23 bytes (20 usable)
• Android can negotiate up to 517
• iOS picks its own, often around 185
• Every link in the mesh can be different

Our header alone is ~54 bytes plus a 64-byte signature. A message doesn't fit in 20 bytes. It barely fits in 185.

First idea: split the message at the sender and relay the pieces. Problem: the next hop might have a smaller MTU. Pieces sized for a 512-byte link don't fit a 185-byte one.

What we do: **fragment per hop.**
Every phone rebuilds the full packet, then re-splits it for each outgoing link's own size.
• `[0][packet]` if it fits
• `[1][groupId][index][total][chunk]` if not
Half-received packets are dropped after 30 s. Messages are capped at 2 KB.

And Bluetooth allows one write in flight per link, so every link gets its own queue (up to 512 frames) sending one at a time.

Low-level networking is packing a suitcase when every airline has a different size limit.

#networking #bluetooth #protocols #systemdesign

### X / Twitter
> How big is a BLE packet? 20 bytes. Or 182. Or 514. Depends on the link.
> So we fragment per hop: each phone rebuilds the packet, then re-splits it for each outgoing link's MTU.
> Networking = packing a suitcase when every airline has a different size limit.

**Image:** [visuals/png/day-10.png](visuals/png/day-10.png)
**Visual idea (if you make your own):** one packet being split 3 ways on a 185-byte link and 1 way on a 512-byte link.
**Notes:** ✅ Real (doc 08 §6). "First idea" is a light framing device.

---

## Day 11 — Android's secrets

### LinkedIn
Android has secrets. Here are two that cost us hours.

**Secret 1: long BLE scans get quietly weakened.**
After roughly 30 minutes, Android weakens a running scan without telling you. Your app thinks it's scanning. It mostly isn't. Phones stop finding each other, and nothing in the logs says why.
Fix: restart the scan every 20 minutes. One timer. Problem gone.

We pieced this together from a Twitter thread, old issue-tracker comments and a lot of `adb logcat -s BleMesh`.

**Secret 2: above ~7 connections, things get flaky.**
Fix: cap links at 7. When full and a new phone shows up, drop the link with the weakest signal (RSSI). Strong neighbours stay; the faraway one goes.

Plus the one everyone knows: Android kills background work. So the mesh runs in a foreground service with a persistent "Offline mesh is on" notification, and the phone keeps relaying with the screen off.

None of this is in the "Getting started with BLE" guide. All of it is in our production code.

#android #bluetooth #mobiledevelopment #lessonslearned

### X / Twitter
> Android BLE secrets nobody tells you:
> 1. Scans running ~30 min get quietly weakened. Restart every 20.
> 2. Above ~7 links, flaky. Cap at 7, drop the weakest RSSI.
> 3. Background = foreground service + notification, or you're dead.
> Not in any getting-started guide.

**Image:** [visuals/png/day-11.png](visuals/png/day-11.png)
**Visual idea (if you make your own):** screenshot of the "Offline mesh is on" notification on a lock screen.
**Notes:** ✅ The fixes are real (20-min `scanRestart`, 7 links, RSSI drop, foreground service). 🎭 "A Twitter thread" as the source is storytelling; change it to wherever you actually found it.

---

## Day 12 — iOS: strict instead of chaotic

### LinkedIn
If Android is chaotic, iOS is strict. Different pain.

**1. No custom data in adverts.** iOS won't let apps put service data in a Bluetooth advertisement. On Android, that's where our node ID lived.
Workaround: iPhones advertise their *name* as "M" + the node ID in hex, like `M1a2b3c4d5e6f7a8b`. Android reads either form. Hacky? Yes. Works across both? Also yes.

**2. Background mode hides you.** In the background, iOS moves your advertised service UUID into an "overflow area" and slows scanning down. A backgrounded iPhone relays far less.
No clever fix here, just honesty: we tell people to keep the app open in critical moments.

**3. No MAC addresses.** iOS hides them for privacy and gives each device a random UUID. Every map in the iOS engine is keyed differently from Android's.

**4. No MTU request.** iOS negotiates its own (~185 bytes) and you live with it.

Same protocol, two very different personalities. Writing one "twin" engine per platform taught me more about each OS than any tutorial.

#ios #swift #corebluetooth #mobiledevelopment

### X / Twitter
> iOS BLE in 4 lines:
> – no custom data in adverts → we hide our node ID in the device name ("M"+hex)
> – background → your service UUID goes to an "overflow area"
> – no MAC addresses, random UUIDs
> – MTU? iOS decides.
> Strict > chaotic. Still pain.

**Image:** [visuals/png/day-12.png](visuals/png/day-12.png)
**Visual idea (if you make your own):** side-by-side "Android advert" vs "iOS advert" byte diagram.
**Notes:** ✅ Real (doc 08 §5, Phase 4; doc 11 §7.6).

---

## Day 13 — We wrote the iOS engine without a Mac

### LinkedIn
Confession: we wrote the entire iOS Bluetooth engine on a Windows PC.

Swift can't be compiled on Windows. Xcode doesn't exist there. So `BleMeshEngine.swift`, 600+ lines of CoreBluetooth, was written blind: line by line against the Java engine that already worked, and against Apple's docs.

No compiler. No autocomplete you can trust. No "Run".

What made it possible:
• The native layer is thin (Day 6). Swift had to move bytes, not think.
• The Java engine was the spec: same UUIDs, same hello frame, same lower-ID rule, same queue per link.
• The JavaScript API was frozen. Same 11 functions. The web code didn't change at all.

Then came Mac day.
Clone. `npm install`. `build:ios`. Open Xcode. Run.
A handful of errors. Fix. Run again.

iPhone in airplane mode. Android in airplane mode. Type "hello".

It showed up on the other phone.

I don't think I've ever been that happy about one word.

#ios #swift #android #buildinpublic

### X / Twitter
> We wrote 600+ lines of Swift CoreBluetooth on a Windows PC. No compiler, no Xcode. The working Java engine was the spec.
> Mac day: build, a few errors, fix, Run.
> iPhone (airplane mode) → Android (airplane mode): "hello"
> Best word I've ever read.

**Image:** [visuals/png/day-13.png](visuals/png/day-13.png)
**Visual idea (if you make your own):** photo of an iPhone and an Android phone side by side, both in airplane mode, same "hello" on screen.
**Notes:** ✅ Written on Windows uncompiled, then built on a Mac and tested iPhone ↔ Android (doc 08 Phase 4). Adjust "a handful of errors" to what really happened.

---

## Day 14 — Half of mobile dev is fighting the build

### LinkedIn
Nobody warns you that half of mobile development is fighting the build, not the code.

Things that broke our Android build:
☠️ JDK 17: too old for Capacitor 8
☠️ JDK 25, the one *bundled with Android Studio*: too new for Gradle 8.14
✅ JDK 21. Exactly 21.

☠️ `INSTALL_FAILED_UPDATE_INCOMPATIBLE`: the APK was signed on a different PC. Uninstall first, and lose that phone's mesh identity.
☠️ Changed the backend URL, forgot to rebuild: the old web code stays inside the app. The URL is baked in at build time.
☠️ The app needs a static Next.js export (`output: "export"`, `trailingSlash: true`), but only the app build, or the website breaks.

Our fix wasn't heroics. It was writing it all down: README steps, an `npm run apk` script that finds a JDK 21 by itself, and a test checklist for every new build.

If a step bit you once, automate it or document it. Future-you doesn't remember.

#android #devops #mobiledevelopment #developerexperience

### X / Twitter
> Android build reality:
> JDK 17 → too old
> JDK 25 (ships WITH Android Studio) → too new for Gradle 8.14
> JDK 21 → ✅ exactly 21
> Then signing mismatches, baked-in URLs, static export for the app only.
> Half of mobile dev is fighting the build.

**Image:** [visuals/png/day-14.png](visuals/png/day-14.png)
**Visual idea (if you make your own):** meme-style "JDK 17 ❌ / JDK 25 ❌ / JDK 21 ✅" card.
**Notes:** ✅ Real (README, doc 08 Phase 0).

---

# Week 3 — Trust nobody

## Day 15 — Every byte in the header is a decision

### LinkedIn
When your radio moves a few KB per second, every byte in the header is a decision.

Our packet:
`version · type · ttl · flags · timestamp (8) · messageId (8) · senderKey (32) · [channelTag 16] · [recipient 8] · length · payload · signature (64)`

Two choices people question:

**1. Why the full 32-byte public key in every packet, not a short 8-byte ID?**
Because on a mesh you can't count on having seen someone's "hello". With the full key, every packet can be verified on its own. 24 extra bytes buys "no lookups, no trust gaps".

**2. Why sign with the TTL set to 0?**
Relays decrement the TTL. If it were signed, every relay would break the signature. So the signature covers everything except the one field relays must change.

The flip side: since the TTL isn't signed, someone could bump it. So whenever a copy with "more hops left" would make us relay again, we check the signature first.

And one rule for the future: if a phone sees a packet type it doesn't know, it still verifies and relays it. It just doesn't show it. Older phones keep helping the mesh after we add features.

#protocols #security #networking #systemdesign

### X / Twitter
> Our BLE packet carries the full 32-byte public key every time, not an 8-byte ID. Why? On a mesh you may never have seen the sender's hello. Full key = every packet verifies on its own.
> And we sign with TTL=0, because relays must change it.

**Image:** [visuals/png/day-15.png](visuals/png/day-15.png)
**Visual idea (if you make your own):** the packet as a colour-coded byte bar.
**Notes:** ✅ Real (doc 08 §6, doc 10 §2.1, C4 hop top-up).

---

## Day 16 — Your friend walks in 10 minutes late

### LinkedIn
Bluetooth mesh has a strange problem: people walk in late.

You and I are chatting. Our friend arrives 10 minutes later. In a normal app, they'd load history from the server.

There is no server.

So: **store-and-forward + SYNC.**
Every phone keeps recent messages. When two phones link up, they swap a SYNC packet: "here's what I already have". The other side sends what's missing.

V1 sent a list of message IDs: up to 200 IDs × 8 bytes = 1.6 KB just to say "here's what I have". Over a link doing a few KB/s, that's a lot of talking about talking.

V2 uses a **Bloom filter**: a compact bit array that answers "do you probably have this ID?"
• ~1% false positives
• capped at 2 KB for ~1,700 IDs
• a fresh random salt every time, so an ID that was a false positive once gets caught next time

Then we added per-sender sequence numbers. If I see Bob's #40 and then #44, I know I'm missing 41–43 and ask for them.

The message reaches your friend not because the network was there, but because the phones remembered.

#algorithms #datastructures #distributedsystems #buildinpublic

### X / Twitter
> Mesh problem: your friend walks in 10 min late. No server to fetch history from.
> So phones remember. On link-up they swap a Bloom filter of message IDs they have (~1% false positives, fresh salt each time) and send what's missing.

**Image:** [visuals/png/day-16.png](visuals/png/day-16.png)
**Visual idea (if you make your own):** two phones exchanging a "bit array" and then only the missing messages.
**Notes:** ✅ Real (doc 08 §7, doc 10 C1 + C4 gap repair).

---

## Day 17 — If you create a channel, are you its server?

### LinkedIn
A question that took us a while: if I create a channel, am I its server?

Instinct says yes. That's how Discord works. That's how our own voice SFU works.

On a mesh, that instinct is a trap. If the channel lives on the owner's phone:
• the owner walks away → the channel dies
• it only reaches people in the owner's radio range
• the owner's battery becomes everyone's problem

We found this exact failure in our research: in Briar, private groups sync through the creator by default, so if the creator is offline, members often don't get messages. We nicknamed it "the SFU problem".

Our answer: **a channel is a tag on packets, not a server.**
• Every phone relays every packet, even for channels it isn't in. Non-members forward bytes they can't read.
• Delivery is filtered: you only see channels you joined.
• History syncs from *any* member nearby, not the owner.
• The owner only matters for admin actions, and can name co-owners and admins.

A channel lives on every member's phone. Nobody closes it by leaving the room.

#systemdesign #p2p #distributedsystems #architecture

### X / Twitter
> If you create a channel on a mesh, are you its server?
> No. That's the trap: owner leaves → channel dies.
> Our channel is just a tag on packets. Everyone relays everything. History syncs from any member. The owner only signs admin stuff.

**Image:** [visuals/png/day-17.png](visuals/png/day-17.png)
**Visual idea (if you make your own):** "Owner = server" (star diagram, broken) vs "Channel = tag" (mesh, healthy).
**Notes:** ✅ Real (doc 09 §2).

---

## Day 18 — "Show channels near me" is not a 5-minute feature

### LinkedIn
"Show me channels near me" sounds like a 5-minute feature.

First idea: put channel names in the Bluetooth advertisement. Every phone already broadcasts one.

Why that fails:
1. A legacy BLE advertisement is 31 bytes. Total.
2. iOS can't put custom data in adverts at all (Day 12).
3. Privacy: anyone with a free BLE scanner app could see which groups are meeting nearby.

So discovery moved up a layer, onto the mesh: `CHANNEL_ANNOUNCE` packets, flooded about once a minute by members of discoverable channels, signed by the owner.

New problem: a channel with 20 members, each announcing once a minute = 20 announces a minute. Spam.

Fix: each member waits 60 s plus 0–15 s of randomness, and **resets its timer when it hears someone else announce the same channel.**
Our simulation: 21 announces in 20 minutes for a 20-member channel. About one a minute, with no coordination at all.

And for private channels, the tag on each message changes every hour (an HMAC of the channel key and the hour), so a relay can't even tell that two messages belong to the same group.

#privacy #bluetooth #systemdesign #engineering

### X / Twitter
> "Show channels near me" = 5 min feature, right?
> BLE adverts: 31 bytes, iOS can't add data, and anyone with a scanner sees your groups.
> So we announce over the mesh. Members reset their timer when someone else announces → 21 announces in 20 min for 20 members.

**Image:** [visuals/png/day-18.png](visuals/png/day-18.png)
**Visual idea (if you make your own):** screenshot of the Channels list with the "Nearby" section showing hop distance and 🔒.
**Notes:** ✅ Real (doc 09 §3, doc 10 C1, C3b hourly tags).

---

## Day 19 — Group encryption on a mesh

### LinkedIn
Group encryption on a mesh was the hardest design call in the whole project.

What we compared:
🔑 **One fixed key** (like a Meshtastic PSK): tiny and simple, but you can never kick anyone.
🔑 **Sender Keys** (Signal/WhatsApp groups): great, but every pair of members must reach each other. On a mesh that splits and merges, that's O(n²) hope.
🔑 **MLS** (RFC 9420): the "right" long-term answer, but it needs one agreed order of changes. Split a mesh in half, make two conflicting changes, and the group breaks. Decentralised MLS is still in IETF drafts.
🔑 **Epoch keys** (the Matrix Megolm idea, adapted): ✅ our pick.

How it works:
• A channel key has a version number (epoch).
• Admins seal the current key to each member's own key.
• **Join** → same epoch. The newcomer gets the key, plus older ones if the channel allows history.
• **Kick** → new epoch for everyone else. The kicked person keeps what they saw, and nothing new.

The insight that unlocked it: you don't need a new key when someone joins. Rotating on join only hides history from newcomers, the opposite of what most groups want.

Every message gets its own key: HKDF(epochKey, messageId) → XChaCha20-Poly1305.

Pick the crypto your network can actually run, not the one that looks best in a paper.

#cryptography #security #e2ee #systemdesign

### X / Twitter
> Group crypto on a mesh, our options:
> fixed key → can't kick anyone
> Sender Keys → every pair must reach each other
> MLS → needs one agreed order; a split mesh breaks it
> Epoch keys → ✅
> Key insight: rotate on kick, not on join.

**Image:** [visuals/png/day-19.png](visuals/png/day-19.png)
**Visual idea (if you make your own):** 4-column comparison table (the one above) as an image.
**Notes:** ✅ Real (doc 09 §5).

---

## Day 20 — Split-brain, on phones

### LinkedIn
Distributed systems' favourite word is "split-brain". We got it on phones.

Half the group walks to another building. An admin on each side kicks someone and rotates the key at the same time. Now there are two "epoch 5"s. Everyone walks back. Which key wins?

You can't ask a server. There's no server.

Rule: **the higher epoch wins; on a tie, the change with the lower SHA-256 hash wins.** Every phone computes the same answer on its own. We also keep both keys from a tie, so messages sent under the loser stay readable.

Then our simulator found a bug in our own rule.
Two admins publishing the *same member-list version* never agreed. Each kept its own. Forever.
Fix: the same tie-break, lower hash wins.

Which caused a second bug: the losing admin's change (say, letting someone in) silently vanished.
Fix: a losing admin re-applies its own last change on top of the winner's.

None of this shows up with two phones on a desk. It showed up because we had a simulator that could split a mesh, rotate keys on one side, keep chatting, and merge it back.

Write the simulator before you need it.

#distributedsystems #testing #security #engineering

### X / Twitter
> Split-brain on phones: two admins rotate the key on two sides of a split mesh. They meet again. Who wins?
> Higher epoch wins; tie → lower hash wins. No server needed.
> Our sim then found 2 bugs in our own rule. Write the simulator before you need it.

**Image:** [visuals/png/day-20.png](visuals/png/day-20.png)
**Visual idea (if you make your own):** timeline diagram: mesh splits → two epoch-5s → merge → one winner.
**Notes:** ✅ Real (doc 10 C3a/C3b, both bugs listed under "two fixes to C3a").

---

## Day 21 — Our invite design let any member let anyone in

### LinkedIn
We designed invites. Then we realised our design let any member let anyone in.

The plan: an invite holds a secret derived from the channel key. Admins auto-approve anyone who proves they know it.

The problem: every member holds the channel key. So every member could mint "valid" invites, and admins would approve them. Admin permissions, bypassed by maths.

The new design:
• An invite is a one-time Ed25519 key pair.
• An admin signs its public half: "mesh-invite ‖ channelId ‖ invitePub ‖ createdAt".
• The joiner signs their join request with the invite key.
• Any admin checks both signatures, and that the signer is still an admin.

Result: only admins can invite, an overheard request is useless to anyone else, and each invite lets one person in. Valid for 7 days.

And a UX compromise: invites are text for now, not QR. Scanning needs a camera plugin; text works today over any app you like.

Security bugs often aren't in the crypto. They're in "who holds which key".

#security #cryptography #appsec #buildinpublic

### X / Twitter
> Our first invite design: a secret derived from the channel key.
> Problem: every member has the channel key → every member could mint invites admins auto-approve.
> Fix: a one-time Ed25519 invite key, signed by an admin.
> Crypto bugs are usually "who holds which key" bugs.

**Image:** [visuals/png/day-21.png](visuals/png/day-21.png)
**Visual idea (if you make your own):** screenshot of the "Create invite" panel ("Lets one person in. Works for 7 days.").
**Notes:** ✅ Real (doc 10 C3b, "Invite design changed from the plan's HMAC secret").

---

## Day 22 — DMs, and the attack we nearly missed

### LinkedIn
In 2020, researchers broke Bridgefy, a Bluetooth mesh messenger that was being used at protests. The lesson the field took: don't invent crypto, sign everything, don't leak who talks to whom.

We kept that paper in mind for DMs.

A DM on our mesh:
• is sealed to the recipient's key (ephemeral X25519 → XChaCha20-Poly1305), so relays can't read it
• is padded to fixed sizes (256 / 512 / 1024 / 2048 B), so its length doesn't hint at the content
• goes to a "mailbox tag", so phones can carry it for someone who's away

The attack we nearly missed: someone intercepts your sealed DM, re-wraps it under *their* signature and sends it on. The recipient sees a valid message "from" the attacker. Your words, their name.

Fix: a second signature *inside* the sealed box, over the recipient's key and the message ID. The recipient checks the inner signer matches the outer sender.

Then delivery: a DM sits in an outbox for 12 h and is re-sent on every new link until an ACK comes back. Lost ACK? The re-send triggers a fresh one.

On screen: sending… → ✓ delivered → or, honestly, "not delivered".

#cybersecurity #cryptography #privacy #e2ee

### X / Twitter
> Mesh DMs: sealed to the recipient, padded to fixed sizes, kept in an outbox for 12h until ACK.
> Attack we nearly missed: re-wrapping someone's sealed DM under your own signature.
> Fix: a 2nd signature inside the box.
> Bridgefy (2020) taught us: sign everything.

**Image:** [visuals/png/day-22.png](visuals/png/day-22.png)
**Visual idea (if you make your own):** nested boxes: outer signature → sealed box → inner signature → padded text.
**Notes:** ✅ Real (doc 10 C6, doc 09 Bridgefy reference). "Nearly missed" is light framing; it was caught at design time.

---

# Week 4 — Scale, design, shipping

## Day 23 — The optimisation we rolled back

### LinkedIn
Our favourite rollback, because the data forced it.

Flooding wastes traffic. A well-known trick: while waiting to relay, count how many copies of the same packet you hear. Heard ≥ 2? Cancel your relay; your neighbours probably covered it.

We built it. It cut traffic by ~45%. 🎉

Then we ran the benchmark.
50 phones: delivery 99.7% → **93.3%**
200 phones: delivery 95.0% → **85.8%**

We were saving bandwidth by losing messages. In an emergency chat app, that isn't a trade-off. It's a bug.

Rolled back. Replaced with two gentler rules:
1️⃣ **Skip neighbours who already have it.** Anyone who sent me the packet while I waited is left out of my relay. If they all have it, I skip. This never costs delivery.
2️⃣ **Hop top-up.** If a copy arrives that came a shorter way (more hops left), relay it again so far-away phones aren't stranded. Signature checked first, since the TTL isn't signed.

Final numbers:
50 phones: 99.7% delivery, **35% fewer packets**
200 phones: 98.2% delivery, **31% fewer packets**

Same or better delivery, a third less traffic.

A benchmark beats a clever idea every time.

#performance #benchmarking #engineering #datadriven

### X / Twitter
> Tried the classic "cancel your relay if you heard ≥2 copies" trick.
> Traffic −45% 🎉
> Delivery at 200 phones: 95% → 85.8% 💀
> Rolled back. New rule: skip neighbours who already sent it to you.
> Result: 31–35% fewer packets, same delivery.

**Image:** [visuals/png/day-23.png](visuals/png/day-23.png)
**Visual idea (if you make your own):** the benchmark table from doc 10 C4 as a bar chart (delivery % and packets/min).
**Notes:** ✅ Real, every number (doc 10 C4).

---

## Day 24 — The bug that became a feature

### LinkedIn
A bug I'm weirdly proud of finding.

Phone B relays #team messages even though B isn't in #team (every phone relays everything, Day 17).
Later, B joins #team and asks nearby members for history.
The history arrives… and B drops all of it.

Why? B's dedup cache already had those message IDs, from when it relayed them. "Seen it, drop it." The exact rule that keeps flooding sane was eating B's history.

The fix grew into a feature: **the carrier cache.**
• Phones keep a small budget (1 MB / 6 h) of packets for channels they're *not* in. Ciphertext they can't read.
• When they join a channel or get new keys, they re-check what they carried.
• They also hand carried packets on during sync.

So a message can cross a gap where no member is around: Alice → a stranger's phone in someone's pocket → that stranger walks past Carol.

Your phone becomes a mail carrier for strangers, without ever being able to open the mail.

#debugging #distributedsystems #engineering #buildinpublic

### X / Twitter
> Bug: a phone relays #team messages before joining. Joins, asks for history… and drops it all. Its dedup cache had already "seen" them.
> The fix became a feature: a 1MB cache of ciphertext for channels you're not in.
> Your phone carries strangers' mail. Can't open it.

**Image:** [visuals/png/day-24.png](visuals/png/day-24.png)
**Visual idea (if you make your own):** comic strip: phone carrying a sealed envelope across a gap between two groups.
**Notes:** ✅ Real (doc 10 C2 "bug fixed", C4 carrier cache).

---

## Day 25 — The bridge that almost broke our text chat

### LinkedIn
The mesh is great locally. But what if your team is split between two cities?

**The internet bridge:** when *any* phone in a group has internet, it forwards its channels' packets (still signed, still encrypted) to a small relay. The other city's online phone pulls them down. Two meshes, no Bluetooth path between them, same channel.

The relay never sees message content: only ciphertext, tags and sender keys. It checks signatures, size (≤ 4.2 KB), timestamps and rate limits, and keeps packets for 24 h for late arrivals. The Lobby is never bridged. Local stays local.

The bug that almost shipped:
We attached a plain WebSocket server (`ws`) to our existing HTTP server with `{ server }`. Clean. One line.

Except in that mode `ws` rejects *every other* upgrade request. Including Socket.IO's. Which is our entire text chat.

Fix: `noServer: true`, and only claim upgrades for `/mesh-bridge`.

One line could have taken down a feature it had nothing to do with. That's why the rule from Day 2 exists: the mesh may *add* to the backend, never change it, and we test chat after every mesh change.

#nodejs #websockets #backend #lessonslearned

### X / Twitter
> Our mesh internet bridge almost killed our text chat.
> `new WebSocketServer({ server })` → ws rejects every other upgrade. Including Socket.IO.
> Fix: noServer + only claim /mesh-bridge upgrades.
> One line, the wrong feature down.

**Image:** [visuals/png/day-25.png](visuals/png/day-25.png)
**Visual idea (if you make your own):** code snippet before/after (`{ server }` → `{ noServer: true }` + upgrade handler).
**Notes:** ✅ Real (doc 10 C5).

---

## Day 26 — Design, part 1: the UX of an offline app

### LinkedIn
Almost nobody posts about the UX of offline and peer-to-peer apps. So let's.

A mesh chat breaks every assumption normal chat UI makes. There's no "online". Messages arrive late, out of order, or not at all. The UI has to tell the truth without being scary.

What we designed for:

📶 **State over silence.** "Looking for phones in range…" instead of an empty screen. A status pill with links and how many messages you've relayed (↻ 15).

🔁 **Hops as a feature.** Tap a message to see "direct" or "2 hops". People love seeing that their message travelled through strangers.

⏳ **Honest waiting.** "Waiting for the channel key…", "Waiting for an admin to let you in…", sending… → ✓ delivered → not delivered. Never pretend it was sent.

🗣 **Human words, not protocol.** Nobody picks a TTL. They pick **Reach**: "Close by (3 phones away)", "Medium (5 phones away)", "Whole mesh (up to 7 phones away)".

🔓 **Privacy explained at the moment of choice:** "Public channels aren't encrypted, so the server could read them."

⚠️ **Errors with exits.** "Mesh couldn't start" always comes with *Turn on Bluetooth* or *Try again*.

In an offline app, the UI is the only way the user can see the network. Design it like an instrument panel, not decoration.

#uxdesign #productdesign #uxwriting #ui

### X / Twitter
> Nobody talks about UX for offline apps. Ours:
> – "Looking for phones in range…", not a blank screen
> – tap a message → "2 hops"
> – sending → ✓ delivered → not delivered, never faked
> – users pick "Reach: close by (3 phones)", not TTL
> Show the network.

**Image:** [visuals/png/day-26.png](visuals/png/day-26.png)
**Visual idea (if you make your own):** 3 phone screenshots: searching state, a message with "2 hops", the Reach picker.
**Notes:** ✅ Real (strings from `components/mesh/*`, `meshUi.ts`).

---

## Day 27 — Design, part 2: a tool, not an AI demo

### LinkedIn
Design part 2: making it look like a tool, not an AI demo.

Our design spec starts with a "don't" list:
❌ giant neon gradient blobs
❌ cartoon-sized rounded pills
❌ muddy low-contrast greys
❌ bouncy toy animations

Then the "do" list:
✅ a warm plum-dark theme ("Dusk") with surfaces lit from above, not flat grey
✅ every colour has one job: lime = act, lilac = voice, mint = mesh and nearby, coral = alerts
✅ Unbounded for headings, Onest for text, Martian Mono for numbers (timestamps, IDs, relay counts)
✅ mint (#6ee7a0) always means "mesh", so you always know you're off the internet

The mobile problem nobody planned for: our Discord-style shell has a 72 px rail and a 240 px sidebar. On a 390 px phone, that left the mesh chat… 78 px wide. 😅
Fix: below 768 px, the channel list becomes a full-screen drawer behind a ☰ button. The chat gets the whole screen.

Small details that matter on a stressful day:
• "Wipe mesh data" takes two taps: "Tap again to wipe everything".
• Leaving a channel you own: "It keeps running on members' phones." Reassurance, written into the copy.

Good design for serious tools is mostly removing things.

#uidesign #designsystems #productdesign #mobiledesign

### X / Twitter
> Design rules for our mesh app: no neon blobs, no cartoon pills, no bouncy springs.
> Every colour has one job, mono font for numbers, mint = "you're on the mesh".
> Funniest bug: on a 390px phone our Discord-style shell left the chat 78px wide. A drawer fixed it.

**Image:** [visuals/png/day-27.png](visuals/png/day-27.png)
**Visual idea (if you make your own):** before/after of the 78 px layout vs the drawer layout; colour token swatches.
**Notes:** ✅ Real (the "don't" list is from doc 06; the theme, colours and fonts are the app's current "Dusk" theme in `frontend/app/globals.css`; the 78 px layout is from doc 10 C1).

---

## Day 28 — Battery and hardening

### LinkedIn
A mesh app that kills your battery is a mesh app people uninstall. One that leaks keys is worse.

**Battery**
• Foreground: continuous scan, up to 7 links
• Background: scan 5 s in every 15 s
• Low battery (< 20%, not charging): at most 3 links, and the phone stops carrying other people's traffic. You become a user, not a relay. The pill shows 🔋 so you know why.

**Keys**
• Browser storage isn't a vault. So a 32-byte storage key lives in the OS's safe (Android Keystore, iOS Keychain, Windows DPAPI) and seals your identity, channel keys and the text of your own DMs.
• Panic wipe deletes that key first, then everything mesh-related, and restarts you as a new identity. Text Chat and Voice data aren't touched.

**Hardening**
• Fuzz tests on every decoder (packets, payloads, invites, sealed boxes) with 500–2,000 mutated or random inputs each
• The router survives 3,000 garbage packets
• At most 8 queued control packets per sender, so one phone can't fill the queue with forgeries

166 mesh tests by the end. Not because tests are fun, but because nobody can debug a report that says "it didn't arrive, somewhere in a field".

#security #mobiledevelopment #testing #batterylife

### X / Twitter
> Battery + security for a BLE mesh:
> background: scan 5s every 15s
> <20%: 3 links, stop relaying for others
> keys sealed by Keystore / Keychain / DPAPI
> panic wipe deletes the key first
> every decoder fuzzed with up to 2k random inputs
> 166 mesh tests.

**Image:** [visuals/png/day-28.png](visuals/png/day-28.png)
**Visual idea (if you make your own):** screenshot of the side panel "This device" section (power mode, "device-sealed").
**Notes:** ✅ Real (doc 10 C7). Check the C7 native parts are switched on in the build you share before posting; doc 10 says they were written before being compiled in.

---

## Day 29 — Shipping to three platforms

### LinkedIn
Building it was half the job. Getting it onto people's devices was the other half.

🤖 **Android:** our website has a "Download APK" button. One script (`npm run apk`) builds the web app, syncs Capacitor, runs Gradle, and drops the APK plus its version and size into the site's public folder. Vercel serves it. Inside the app, the button hides itself.

🍎 **iPhone:** no $99 developer account yet, so: AltStore. Each tester installs with their own Apple ID; the app lasts 7 days and refreshes over Wi-Fi. Not elegant, but free and it works. TestFlight when we're ready.

🖥 **Windows:** we didn't want Electron's 100+ MB. We used Wails (Go + the system WebView): about 14 MB. A small Go Bluetooth layer lets a PC join the mesh.
One honest limit: Windows can't reliably host the mesh's BLE service, so a PC only connects *to* phones. Two PCs talk through a phone in range, or through the internet bridge.

Same Next.js frontend. Three native shells. One TypeScript mesh brain.

That's the payoff of Day 6: the desktop app needed a new radio driver, not a new app.

#mobiledevelopment #golang #android #ios

### X / Twitter
> Shipping the BLE mesh:
> Android → APK button on our site (one npm script → Vercel)
> iPhone → AltStore, 7-day refresh, $0
> Windows → Wails, ~14MB, Go BLE layer
> Same frontend, 3 native shells, 1 TypeScript brain. Desktop needed a radio driver, not a new app.

**Image:** [visuals/png/day-29.png](visuals/png/day-29.png)
**Visual idea (if you make your own):** the three devices (Android, iPhone, Windows laptop) showing the same mesh chat.
**Notes:** ✅ Real (README).

---

## Day 30 — What we learned

### LinkedIn
30 days ago I asked: what happens to a chat app when the internet dies?

Now it keeps working.

Our offline mesh, by the numbers:
📱 Android, iPhone and Windows, talking to each other
📡 up to 7 hops, phone to phone
🔐 signed messages, encrypted channels and DMs
🧪 166 mesh tests, plus 20- to 200-phone simulations
🧱 zero changes to Text Chat or Voice to get here

What I'd tell anyone starting a P2P or Bluetooth project:
1. The network is the unstable part. Don't build for a stable map. (Day 3)
2. Dumb and everywhere beats smart and fragile. (Day 4)
3. Keep native code thin; put the brain in one place. (Day 6)
4. Build the simulator before the hardware. (Day 7)
5. Platform bugs are permanent. Design retry policies, not fixes. (Day 8)
6. Pick crypto your topology can actually run. (Day 19)
7. Benchmarks beat clever ideas. (Day 23)
8. In offline apps, the UI is the user's only view of the network. (Day 26)

What's next: Noise XX for forward secrecy in DMs, QR invites and fingerprint scanning, real battery numbers across phones. And maybe LoRa, because a jammer that covers 2.4 GHz blocks Bluetooth too, and the only answer to that is a different radio.

Want to try it? The APK link is in the comments. Grab a friend, turn on airplane mode, say hello.

Thanks for following along. Which day should I turn into a deep-dive?

#buildinpublic #softwareengineering #bluetooth #meshnetworking

### X / Twitter
> 1/ 30 days ago: what happens to a chat app when the internet dies?
> Now: Android, iPhone, Windows, 7 hops over Bluetooth, encrypted channels + DMs, 166 tests, 0 changes to the online app.

> 2/ Lessons: the network is the unstable part · flood > routes · thin native · simulate first · benchmarks > clever ideas · the UI is the user's view of the network

> 3/ Next: Noise XX, QR invites, LoRa for when 2.4GHz is jammed. APK link below. Airplane mode on. Say hi.

**Image:** [visuals/png/day-30.png](visuals/png/day-30.png)
**Visual idea (if you make your own):** a collage of the best visuals from the series, or a single photo of a table full of phones.
**Notes:** ✅ Real. Update the test count if it has grown.

---

# Bonus

## Day 31 — We tested it on a real phone. Here's what broke.

**Scheduled on LinkedIn:** Tue, Dec 29, 2026, 10:00 AM (the day after Day 30), with `day-31.png` attached. Scheduled 2026-12-19.

### LinkedIn
Bonus · Day 31 — We tested it on a real phone. Here's what broke.

Day 30 said it works. Then I plugged in a real phone.

One afternoon. One Realme on Android 15. Headphones on.

Here's what broke, and what we changed.

🔵 The app kept asking me to turn on Bluetooth. It was on. I was listening to music on it.
If the mesh ever started while Bluetooth was off, it gave up and stopped watching. The "Turn on" button then asked Android to enable a radio that was already on, and Android showed nothing.
Now it watches Bluetooth even when the mesh is down, and restarts by itself.

🎧 My headphones showed up as mesh peers. Android reports every Bluetooth connection to every app that hosts a service, earbuds included. Now only devices that subscribe like a phone become links.

🎧 Music stuttered while the mesh was searching. It scans and advertises at full power on the same 2.4 GHz radio as the audio. Not fixed yet. Next: back off the radio while audio plays.

🔑 The scary one: the phone had quietly become a different person on the mesh.
Android had restored the app's data from a backup, but never the Keystore key that locked it. So the key store failed on every launch, the app made a new identity, and lost ownership of a channel it had created.
Now mesh data isn't backed up, an identity that won't unlock is never overwritten, and the app tells you when it happens.

👤 It asked for my name on every launch, and a typo made me a new person. Now: pick once, rename once a week, and everyone sees "Alex is now Sam".

📶 Chat said ● ONLINE with the server down, and messages sat on "sending…" forever. Now: "No server" and "Not sent · Retry".

◀ Android's Back button closed the whole app. ⌨ The tab bar rode up on top of the keyboard. Both fixed.

📦 Still open: the APK won't install on Nothing phones. Debug signing and Play Protect are the suspects. Got one? Tell me the exact error.

193 tests passed the whole time. None of them had headphones.

A simulator proves the protocol. Only a real phone proves the app.

What bug only ever showed up on a real device for you?

🔗 Try it yourself: https://lnkd.in/getzuQ2Q

#buildinpublic #android #bluetooth #mobiledevelopment #androiddev #ios #iosdev #appdevelopment #opensource

### X / Twitter
> 1/ Day 30: "it works". Then I plugged in a real phone (Android 15, headphones on).
> It asked me to turn on Bluetooth. Bluetooth was on, playing my music.
> The mesh had given up when BT was off once, and never looked again. Now it watches and restarts itself.

> 2/ The scary one: Android restored the app's data from a backup, but not the Keystore key that locked it.
> The phone silently became a new identity and lost its own channel.
> Now: no backups for mesh data, never overwrite an identity you can't unlock, and warn the user.

> 3/ Also: earbuds showing up as mesh peers, a name prompt on every launch, "● ONLINE" with the server down, Back closing the app.
> Fixed. Still open: music stutters while scanning, and installs on Nothing phones.
> 193 tests green the whole time. None had headphones.

**Image:** [visuals/png/day-31.png](visuals/png/day-31.png)
**Visual idea (if you make your own):** a photo of the phone on the desk, plugged into the laptop, earbuds next to it, with the "secure key store was reset" notice on screen.
**Notes:** ✅ Real, all from the Dec 19 phone test (docs/13, docs/14, docs/15 in the repo). Fixed: the Bluetooth loop, headphones as peers, the identity loss after a backup restore, the name prompt, the fake "online", Back, the keyboard. **Not fixed:** the music stutter (its cause, the mesh using the radio at full power alongside audio, is the likely one but wasn't measured) and installs on Nothing phones (cause unknown until someone sends the error). Don't call those fixed if asked. "193 tests" is the frontend suite (mesh + profile tests).
