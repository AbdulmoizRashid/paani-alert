# Deploy on Google Cloud (one Compute Engine VM)

The app stores data in SQLite, so it needs a disk that survives restarts. A small VM has one.
Do **not** deploy this version to Cloud Run as it is: its disk is erased, and you would lose all data.
(Cloud Run needs a move to Cloud SQL first.)

You need: a Google Cloud project with billing turned on, and a domain name (for HTTPS).

1. Compute Engine → Create instance: Ubuntu 24.04, `e2-small`, allow HTTP and HTTPS traffic.
2. Reserve a static external IP for it and point your domain's A record to that IP.
3. Open SSH on the VM, install Docker (https://docs.docker.com/engine/install/ubuntu/), and clone this repository.
4. In the project folder create `.env` (never commit it):

   ```
   DOMAIN=your-domain.example
   SERVICE_PASSWORD=choose-a-long-password
   BETTER_AUTH_SECRET=at-least-32-random-characters
   BETTER_AUTH_API_KEY=from-the-better-auth-dashboard
   GEMINI_API_KEY=optional
   GEMINI_API_KEY2=optional-second-key
   ```

5. `sudo docker compose up -d --build`
6. Open `https://your-domain.example`.

Update later: `git pull && sudo docker compose up -d --build`

Back up the data: `sudo docker compose cp app:/data/paani.db ./backup.db`

## CI/CD (GitHub Actions)

`.github/workflows/ci-cd.yml` runs the tests, builds the website and starts the Docker stack on every
pull request. On `main` it then deploys to the VM. Do the manual setup above once first.

On the VM, make a key that only GitHub will use, and allow it:

```
ssh-keygen -t ed25519 -N "" -C github-deploy -f ~/deploy_key
cat ~/deploy_key.pub >> ~/.ssh/authorized_keys
```

In GitHub: Settings → Secrets and variables → Actions → New repository secret.

| Secret | Value |
|---|---|
| `VM_HOST` | the VM's static IP |
| `VM_USER` | the output of `whoami` on the VM |
| `VM_SSH_KEY` | the output of `cat ~/deploy_key` |
| `VM_KNOWN_HOSTS` | the VM's IP, a space, then the output of `cat /etc/ssh/ssh_host_ed25519_key.pub` |

Then delete the private key from the VM: `rm ~/deploy_key`. This key can control the whole VM,
so paste it only into the GitHub secret. Anyone who can push to `main` can deploy.

## Before real users

- HTTPS is required: phones block location and microphone on plain HTTP.

- Emails and phone numbers are not verified, and there is no "forgot password" yet.
- In the Better Auth dashboard, set the app URL to `https://your-domain.example` (auth is at `/api/auth`).
- Back up accounts too: `/data/auth.db`.
- Publish a privacy notice: the app stores names, phones, addresses and locations.
- Run a single app process. The booking lock and login limits live in memory.
