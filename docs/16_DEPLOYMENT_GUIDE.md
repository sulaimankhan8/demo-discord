# Putting Demo Discord online: step by step

> **Written:** 2026-12-26. **Tested:** the same containers, Nginx file and settings were run on a PC: chat, reactions, a
> video call between two browsers, a database outage and a Redis restart. **Not tested yet:** the real BigRock server,
> Certbot and the GitHub deploy, because the server isn't bought yet. Menu names on websites can change a little.

## The picture

```mermaid
graph LR
    Web["Website on Vercel"] -->|https| N
    Apps["Phone and desktop apps"] -->|https| N
    subgraph Server["Your server"]
        N["Nginx + Certbot"] --> API["api: chat and calls"]
        API <--> R["Redis"]
        R --> W["3 workers: messages, reactions, analytics"]
    end
    Web -->|"voice and video, ports 44444-44445"| API
    W --> DB["Supabase database"]
    API --> DB
```

The website stays on Vercel. The backend, Redis and the workers run on the server. The database is in Supabase.

**Know this before you share the link:** people sign in with only a username and no password. Anyone can type someone
else's username and write as them. That is fine for a demo, not for private conversations.

## How to use this guide

Do the steps in order. Every step has three parts:

- **Do**: what to click or type.
- **You should see**: how to know it worked. If you see something else, stop and look at [Problems](#problems).
- **Next**: what is coming.

Words used here:

| Word | Meaning |
| :--- | :--- |
| Server (VPS) | A computer in a data centre that is always on. You type commands to it from your PC. |
| SSH | The safe way to type commands on the server from your PC. |
| Docker | Runs the app in a sealed box (a container) with everything it needs. |
| Nginx | The front door. It takes every visit from the internet and passes it to the right app. One Nginx serves all your apps. |
| Certbot | Gets the free HTTPS certificate (the padlock) and renews it by itself. |
| GitHub Actions | GitHub's computers. They build the app, so the server never has to. |
| Domain | A name such as `api.example.com` that points to the server's number (its IP address). |

Replace these everywhere: `SERVER_IP` = your server's number, `api.example.com` = your real name for it.

**Where to type:** blocks marked `powershell` go in PowerShell on your PC. Blocks marked `bash` go in the server's
window, after you log in with SSH.

**All your apps share one server.** If you already did steps 1 to 3 for another app, step 3 tells you what to skip.

---

## Step 1: Buy the server

**Do**

1. On BigRock open **Self-Managed VPS** and pick **NVMe 4**, India, 1 year (2 cores, 4 GB memory, 100 GB disk).
2. At checkout choose:

   | Setting | Choose | Why |
   | :--- | :--- | :--- |
   | Operating system | **Alma Linux 9** | The setup script is made for it |
   | Backup | None | The databases are not on this server |
   | Control panel | None | It costs money and eats memory |
   | Billing panel | None | Only for people who resell hosting |

3. Pay, then turn **auto-renew off**, because the second year costs much more. Put a reminder in your calendar one
   month before it ends.

**You should see** an email, or a page in the BigRock panel, with the server's **IP address** and the **root password**.

**Next**: you log in for the first time and swap the password for a key.

---

## Step 2: Log in with a key

A key is a file on your PC that opens the server. Bots try passwords on every server all day; they can't guess a key.

**Do**

1. Make two keys on your PC: one for you, one for GitHub. Give yours a passphrase if you like. For the GitHub key,
   press Enter twice to leave the passphrase empty (GitHub can't type one).

   ```powershell
   ssh-keygen -t ed25519 -f $HOME\.ssh\bigrock
   ```
   ```powershell
   ssh-keygen -t ed25519 -f $HOME\.ssh\bigrock_github -C github-deploy
   ```

2. Put your key on the server. It asks for the root password from BigRock. Nothing shows while you type it.

   ```powershell
   Get-Content $HOME\.ssh\bigrock.pub | ssh root@SERVER_IP "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
   ```

3. Log in with the key:

   ```powershell
   ssh -i $HOME\.ssh\bigrock root@SERVER_IP
   ```

**You should see** the first time: `Are you sure you want to continue connecting`. Type `yes`. Then a line ending in `#`,
such as `[root@server ~]#`, **without** a question for the server's password.

4. Only if that worked, turn password login off. **Keep this window open** until you have tested a second one.

   ```bash
   printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/10-keys-only.conf
   sshd -t && systemctl reload sshd
   ```

5. Open a second PowerShell window and log in again with the command from point 3.

**You should see** the second window log in too. If it doesn't, type `rm /etc/ssh/sshd_config.d/10-keys-only.conf` and
`systemctl reload sshd` in the first window, and check point 2.

**Next**: one script installs everything the server needs.

---

## Step 3: Prepare the server

The script installs Docker, Nginx, Certbot, a firewall and 2 GB of spare memory (swap), and makes a user called
`deploy` that runs the apps. It is safe to run again. For a second app, run this app's own script too: finished parts are
skipped and it adds what this app needs.

**Do**

1. From this project's folder on your PC, copy the script up:

   ```powershell
   scp -i $HOME\.ssh\bigrock deploy/server-setup.sh root@SERVER_IP:/root/demo-discord-setup.sh
   ```

2. Run it on the server. It takes a few minutes.

   ```bash
   bash /root/demo-discord-setup.sh
   ```

**You should see** headings such as `== Firewall`, and at the end `Done.`

3. Let your key and GitHub's key log in as `deploy`. First show GitHub's **public** key on your PC and copy the line:

   ```powershell
   Get-Content $HOME\.ssh\bigrock_github.pub
   ```

   Then on the server, with that line pasted between the quotes (skip this if you did it for another app):

   ```bash
   cat /root/.ssh/authorized_keys > /home/deploy/.ssh/authorized_keys
   echo 'PASTE THE GITHUB PUBLIC KEY LINE HERE' >> /home/deploy/.ssh/authorized_keys
   chown deploy:deploy /home/deploy/.ssh/authorized_keys
   chmod 600 /home/deploy/.ssh/authorized_keys
   restorecon -R /home/deploy/.ssh
   reboot
   ```

4. Wait a minute, then log in as `deploy`:

   ```powershell
   ssh -i $HOME\.ssh\bigrock deploy@SERVER_IP
   ```

   ```bash
   docker run --rm hello-world
   ```

**You should see** `Hello from Docker!`. Now open `http://SERVER_IP` in your browser: a test page means Nginx is running.

> `deploy` may use Docker, which gives it full power over the server. Guard both key files like passwords.

**Next**: you give the server a name.

---

## Step 4: Point a domain at the server

The website uses `https`, and browsers then refuse a backend without `https`. HTTPS needs a name, not just a number.

**Do**, one of these:

- **Your own domain**: in its DNS settings add a record. Type `A`, Name `api`, Value `SERVER_IP`.
- **Free, for now**: on duckdns.org sign in, make a name, and type `SERVER_IP` next to it. You get something like
  `my-discord.duckdns.org`.

Then check it:

```powershell
nslookup api.example.com
```

**You should see** your `SERVER_IP` in the answer. It can take a few minutes, sometimes an hour. **Don't go to step 10
before this works**: Certbot needs it.

**Next**: the database.

---

## Step 5: Make the database

**Do**

1. In Supabase make a **new project**, in a region close to the server (Mumbai). For the database password use only letters
   and numbers: signs such as `@` or `/` break the address below. Save it in your password manager.
2. Press **Connect** and copy the **Session pooler** address (port `5432`). The "direct" one doesn't work from most servers.
3. Put your password in it, and make the end look exactly like this:

   ```
   ...pooler.supabase.com:5432/postgres?uselibpqcompat=true&sslmode=require
   ```

4. In the project's settings, find **Data API** and turn it off. This app doesn't use it, and the tables have no rules that
   would protect them there.
5. Make the tables, from this project's folder on your PC. Keep the single quotes:

   ```powershell
   cd backend
   npm install
   $env:DATABASE_URL='PASTE THE WHOLE ADDRESS HERE'
   npx drizzle-kit push
   Remove-Item Env:DATABASE_URL
   ```

**You should see** `Changes applied`, and in Supabase's **Table Editor** tables such as `users` and `messages`.

**Next**: the settings file on the server.

---

## Step 6: The settings file (`.env`)

**Do**

1. Copy two files up from your PC:

   ```powershell
   scp -i $HOME\.ssh\bigrock deploy/docker-compose.yml deploy/.env.example deploy@SERVER_IP:/opt/apps/demo-discord/
   ```

2. Log in as `deploy` and open the settings:

   ```bash
   cd /opt/apps/demo-discord
   cp .env.example .env
   chmod 600 .env
   nano .env
   ```

3. Fill in three lines, then save with Ctrl+O, Enter, Ctrl+X:

   | Name | Value |
   | :--- | :--- |
   | `DATABASE_URL` | The address from step 5 |
   | `PUBLIC_IP` | `SERVER_IP`. Calls need it. |
   | `CORS_ORIGINS` | `https://demo-discord-seven.vercel.app`: only this website may use the backend. No slash at the end. |

**You should see** the three filled-in lines when you type `cat .env`. This file holds a password: never send it to anyone
or put it on GitHub.

**Next**: GitHub builds the app.

---

## Step 7: Let GitHub build it

**Do**

1. Push the branch:

   ```powershell
   git push -u origin deployment
   ```

2. On GitHub open **Actions** and watch the run called **Backend**. It takes a few minutes.
3. When it is done, open your GitHub profile, **Packages**, `demo-discord-backend`, **Package settings**. If it is private,
   change the visibility to **Public**, so the server can download it without a password. The code is public anyway, and there
   are no secrets in the package.

**You should see** a green tick at `build`. `deploy` is skipped for now; you turn it on in step 11.

**Next**: the app starts on the server.

---

## Step 8: Start it

**Do**, as `deploy` on the server:

```bash
cd /opt/apps/demo-discord
docker compose pull
docker compose up -d --wait
docker compose ps
```

**You should see** five lines: `api` and `redis` with `healthy`, and three workers with `Up`. Then:

```bash
curl http://127.0.0.1:4000/health
```

**You should see** an answer in which the database and Redis are fine. If the database is not, check `DATABASE_URL`.

A free Supabase project goes to sleep after a week without use. This asks it one small question every day:

```bash
(crontab -l 2>/dev/null; echo '17 3 * * * curl -fsS http://127.0.0.1:4000/health > /dev/null') | crontab -
crontab -l
```

**You should see** that line printed back.

**Next**: Nginx connects it to the internet.

---

## Step 9: Nginx, the front door

The app is running, but only the server itself can reach it. Nginx connects it to the internet.

**Do**

1. Copy the settings file up from your PC:

   ```powershell
   scp -i $HOME\.ssh\bigrock deploy/nginx/demo-discord.conf root@SERVER_IP:/etc/nginx/conf.d/
   ```

2. Log in as `root`, put your real name in, and test the file:

   ```bash
   sed -i 's/server_name .*/server_name api.example.com;/' /etc/nginx/conf.d/demo-discord.conf
   nginx -t
   ```

**You should see** `syntax is ok` and `test is successful`. If not, don't go on: the message names the wrong line.

3. Load it and try it:

   ```bash
   systemctl reload nginx
   curl http://api.example.com/healthz
   ```

**You should see** `{"ok":true}`

`502 Bad Gateway` instead means Nginx works but can't reach the app: see [Problems](#problems).

**Next**: the padlock.

---

## Step 10: Certbot, the padlock (HTTPS)

**Do**, as `root` on the server:

```bash
certbot --nginx -d api.example.com
```

It asks for your email (for warnings) and whether you accept the terms. Then it gets the certificate, changes the Nginx
file for you, and sends `http` visitors to `https`.

**You should see** `Successfully deployed certificate` and `Congratulations!`.

Now test the renewal, because a certificate lasts 90 days at most:

```bash
certbot renew --dry-run
systemctl list-timers certbot-renew.timer
```

**You should see** `all simulated renewals succeeded`, and a line with the next run. From now on it renews by itself.

Open `https://api.example.com/healthz` in your browser: there is a padlock and the same answer as in step 9.

> Don't copy the Nginx file from the project over this one again: that would remove Certbot's lines. If you must, run the
> `certbot` command again afterwards and choose to reinstall the certificate.

**Next**: updates that install themselves.

---

## Step 11: Automatic updates

After this, every push to the `deployment` branch builds the app and puts it on the server.

**Do**

1. On your PC, get the server's identity, so GitHub can be sure it talks to the right server:

   ```powershell
   ssh-keyscan -t ed25519 SERVER_IP
   ```

2. On GitHub open the repository, then **Settings > Secrets and variables > Actions**. In the **Secrets** tab add:

   | Name | Value |
   | :--- | :--- |
   | `SERVER_HOST` | `SERVER_IP` |
   | `SERVER_KNOWN_HOSTS` | The whole line from point 1 that starts with the IP |
   | `SERVER_SSH_KEY` | Everything in the file `bigrock_github` (**without** `.pub`), including the BEGIN and END lines |

3. In the **Variables** tab add `DEPLOY_ENABLED` with the value `true`.
4. Open **Actions**, choose **Backend**, press **Run workflow**, and pick the `deployment` branch.

**You should see** two green ticks: `build`, then `deploy`. The second one only turns green when the new version answers
its health check.

**Next**: the website learns the new address.

---

## Step 12: Tell the website where the backend is

**Do**

1. In Vercel open the project, then **Settings > Environment Variables**. Set both for Production:

   | Name | Value |
   | :--- | :--- |
   | `NEXT_PUBLIC_API_URL` | `https://api.example.com` |
   | `NEXT_PUBLIC_SOCKET_URL` | `https://api.example.com` |

2. These are built into the website, so it has to be built again: **Deployments**, the newest one, **Redeploy**.

**You should see** the website online, able to sign in and show the chat.

**Next**: a real test with two devices.

---

## Step 13: Test it like a user

Use your PC and your phone. Put the phone on **mobile data**, not your Wi-Fi: that is the honest test for calls.

| Do | You should see |
| :--- | :--- |
| Sign in with two different usernames | Both appear online |
| Send a message from each | It arrives at once on the other |
| Reload the page | The messages are still there |
| React to a message | The count changes on both |
| Join voice on both | You hear and see each other |
| On the server: `docker compose restart api` | Both reconnect within seconds |

**Next**: the phone and desktop apps.

---

## Step 14: Rebuild the apps

The apps have the backend address built in, so old copies still look for the old one.

**Do**

1. In `frontend/.env.capacitor` and `frontend/.env.desktop` set both addresses to `https://api.example.com`, and in the first
   one also `CAP_ALLOW_HTTP=false`.
2. Build them:

   ```powershell
   cd frontend
   npm run build:app
   ```
   ```powershell
   npm run desktop
   ```

3. Make the signed Android file the way you did before, and put the new files where people download them.

**You should see** the new app sign in and chat, on mobile data too.

**That's it.** The rest of this page is for later.

---

## Everyday work

Log in as `deploy`, then `cd /opt/apps/demo-discord`.

| I want to... | Do this |
| :--- | :--- |
| Put new code online | Merge it into the `deployment` branch and push. GitHub does the rest. |
| See if all is well | `docker compose ps` |
| Read the messages of the app | `docker compose logs --tail 100 -f api` (Ctrl+C to leave) |
| See memory use | `docker stats --no-stream` |
| Restart the app | `docker compose restart` |
| Use changed settings from `.env` | `docker compose up -d` (a restart is not enough) |
| See free disk space | `df -h /` |
| Update the server, once a month | As `root`: `dnf upgrade -y`, then `reboot`. The apps start again by themselves. |

### Go back to the version before

1. On GitHub open **Commits** on the `deployment` branch and copy the full, 40-character id of the last good one.
2. On the server open `.env` with `nano .env` and put that id after `IMAGE_TAG=`. Save with Ctrl+O, Enter, Ctrl+X.
3. `docker compose up -d`

**You should see** `docker compose ps` say `healthy` within a minute. The next push replaces it again.

### Make a backup

The free Supabase plan makes none. Once in a while, on your PC with Docker Desktop running (here the address ends in just
`?sslmode=require`):

```powershell
docker run --rm -v "${PWD}:/backup" postgres:17-alpine pg_dump 'PASTE THE ADDRESS HERE' -f /backup/demo-discord.sql
```

**You should see** a new file `demo-discord.sql`. It holds people's messages: keep it private and out of Git.

### Try it on your PC first

This runs the whole server setup at home, with a throwaway database:

```powershell
cd deploy
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

In a second window, make the tables: in `backend`, set `$env:DATABASE_URL='postgres://postgres:local@127.0.0.1:15433/discord'`
and run `npx drizzle-kit push`. Stop with Ctrl+C. To delete it all, run the same `docker compose` line with `down -v` at the end.

## Problems

| You see | Why | Do |
| :--- | :--- | :--- |
| `docker compose ps` shows `Restarting` | A setting is missing or wrong | `docker compose logs --tail 50 api`: the first error names it |
| `502 Bad Gateway` | Nginx can't reach the app | `docker compose ps`. If the app is healthy, run `setsebool -P httpd_can_network_connect 1` as `root` |
| `password authentication failed` | Wrong password in `DATABASE_URL` | Set a new one in Supabase, letters and numbers only |
| `self-signed certificate in certificate chain` | The end of the address is missing | It must end in `?uselibpqcompat=true&sslmode=require` |
| `too many clients` or `max clients reached` | More than about 15 database connections | Stop other programs that use this database; keep `DB_POOL_MAX` as it is |
| The website loads but never connects | Address or allowed website is wrong | Check step 12, and that `CORS_ORIGINS` is exactly the website's address |
| Chat works, calls don't | Voice ports or `PUBLIC_IP` | Check `PUBLIC_IP`; as `root`: `firewall-cmd --list-ports` must show `44444-44445` for tcp and udp. Look for a firewall in the BigRock panel too |
| Calls fail only on some office or college Wi-Fi | That network blocks the ports | A TURN relay is needed; the website reads `NEXT_PUBLIC_TURN_URL`, `_USERNAME` and `_CREDENTIAL` |
| Certbot: `Timeout during connect` or `NXDOMAIN` | The name doesn't point to the server yet | Repeat step 4, then try again. After 5 failures wait an hour |
| GitHub `deploy`: `Permission denied (publickey)` | Wrong key | Step 3 point 3, and the whole private key in `SERVER_SSH_KEY` |
| GitHub `deploy`: `Host key verification failed` | Wrong or old identity | Step 11 point 1 again |
| `denied` when the server downloads the app | The package is private | Step 7 point 3 |

## Good to know

- **Calls use two ports**, one per processor core. On a bigger server raise `MEDIASOUP_WORKERS` in `docker-compose.yml`, and
  open as many ports there and in the firewall.
- **Redis holds messages for a moment** before they reach the database, and saves them to disk every second.
- **Notifications are off** (`NOTIFICATIONS_ENABLED`), because no screen shows them yet and they would fill the database.
