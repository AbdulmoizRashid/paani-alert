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
   GEMINI_API_KEY=optional
   ```

5. `sudo docker compose up -d --build`
6. Open `https://your-domain.example`.

Update later: `git pull && sudo docker compose up -d --build`

Back up the data: `sudo docker compose cp app:/data/paani.db ./backup.db`

## Before real users

- Phone numbers are not verified by SMS, and there is no "forgot password" yet.
- Publish a privacy notice: the app stores names, phones, addresses and locations.
- Run a single app process. The booking lock and login limits live in memory.
