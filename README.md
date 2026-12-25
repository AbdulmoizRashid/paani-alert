# Paani Alert

Report water problems in Karachi, book a water container, and see proof that the work got done.

CodeStorm Karachi, Hack Day 2026. Track: Paani Alert.

**Live:** https://35-200-162-148.sslip.io

## Problem

Water problems go unreported, streets flood before anyone is warned, and tanker orders can be marked delivered without the customer agreeing.

## Solution

One web app for residents, drivers and the service team, built on one rule: **nothing is closed without proof**. A problem is Fixed only when staff send a new photo and a resident confirms it. A delivery closes only with the customer's 4-digit code. A complaint closes only when the person who made it says it is solved.

## Who does what

| Side | Address | Can do |
|---|---|---|
| Website | `/` | See services and live flood alerts, read common questions |
| Resident | `/app` | Report a problem, book a container, track the driver, chat, complain, rate, print a receipt |
| Driver | `/driver` | Start a trip, share live location, chat, give a new time, close with the code |
| Service team | `/service` | Handle reports, add providers, times and drivers, assign orders, answer complaints, publish warnings |

## Architecture

```mermaid
flowchart LR
    subgraph People
        R[Resident]
        D[Driver]
        S[Service team]
    end
    R & D & S -->|HTTPS| C[Caddy<br/>HTTPS certificate]
    C --> A[FastAPI app<br/>also serves the React website]
    A -->|/api/auth| B[Better Auth server<br/>Node]
    A --> DB[(paani.db<br/>SQLite)]
    B --> ADB[(auth.db<br/>SQLite)]
    A --> AI[OpenAI or Gemini]
    A --> W[Open-Meteo<br/>rain forecast]
```

The three services (Caddy, app, auth) run with Docker Compose on one Google Compute Engine VM.

## Water container order

```mermaid
sequenceDiagram
    actor R as Resident
    participant A as Paani Alert
    actor S as Service team
    actor D as Driver
    R->>A: Choose a free time and pin the house
    A-->>R: Order, price and 4-digit code
    S->>A: Assign a driver
    D->>A: Start trip
    loop While on the way
        D->>A: Live location
        A-->>R: Position and estimated minutes
    end
    D-->>R: Water arrives
    R-->>D: Gives the code
    D->>A: Close with the code
    A-->>R: Delivered, receipt and rating
```

If no time is free, the order waits until the service team gives it one. The resident can dispute a delivery.

## Problem report

```mermaid
stateDiagram-v2
    [*] --> New: resident sends photo and location
    New --> InProgress: staff start work
    InProgress --> FixSubmitted: staff send an after photo
    FixSubmitted --> Fixed: resident confirms
    FixSubmitted --> InProgress: resident rejects
    Fixed --> [*]
```

Public reports of the same type within 50 m are merged. Household problems stay private and are never merged.

## Complaint

```mermaid
stateDiagram-v2
    [*] --> Open: from a booking, with text, voice note or photo
    Open --> Answered: team replies
    Open --> Solved: team marks solved
    Answered --> Solved: team marks solved
    Solved --> Closed: person who complained confirms
    Solved --> Open: not solved
    Closed --> [*]
```

| Priority | Categories | First answer | Solved |
|---|---|---|---|
| High | Dirty water | 30 min | 4 hours |
| Medium | Late, less water, behaviour | 4 hours | 24 hours |
| Normal | Overcharged, other | 24 hours | 3 days |

## AI

- **Photo triage:** rates the urgency of a report photo from 1 to 5. Without AI a default rule per problem type is used, and the screen says so.
- **Paani Madadgar:** a chat helper on the website and resident pages. It answers about booking, rain safety and the signed-in person's own order, complaint and report statuses, in the language of the question.

```mermaid
flowchart LR
    Q[Question] --> L{Within the limit?<br/>10 per 10 minutes}
    L -->|no| N[Ask to wait]
    L -->|yes| F[Add statuses and times,<br/>rain forecast, warning areas]
    F --> M[OpenAI or Gemini]
    M --> Ans[Short answer]
```

The person's question and these statuses are sent to the AI service. The app does not add names, phones, addresses or delivery codes.

Set at least one key in `.env`. When a key fails, runs out of quota or the model is busy, the next one takes over: both Gemini keys on one model, then both on the other, then OpenAI. Chat starts with the faster `gemini-flash-lite-latest`, photo rating with `gemini-flash-latest`.

```
GEMINI_API_KEY=your key
GEMINI_API_KEY2=a second key (optional)
# GEMINI_MODEL=gemini-flash-latest
# OPENAI_API_KEY=last choice (optional)
# OPENAI_MODEL=gpt-5.4-mini
```

## Tech stack

| Part | Tools |
|---|---|
| Web app | React, Vite, Tailwind CSS, Leaflet with OpenStreetMap, three.js, built from our Stitch design |
| API | Python, FastAPI, SQLite |
| Sign-in | Better Auth (Node) |
| AI | OpenAI or Google Gemini |
| Forecast | Open-Meteo |
| Hosting | Docker Compose, Caddy, Google Compute Engine |

Written in a functional style: pure rules in `core/rules.py`, side effects in `adapters/`, use cases in `services.py`, HTTP API in `api.py` and the `*_api.py` files, screens in `client/src/`.

## Run it locally

Needs Python and Node.js. Create `.env` in the project folder (never commit it):

```
BETTER_AUTH_SECRET=at least 32 random characters
SERVICE_PASSWORD=password for the service team
```

Terminal 1:

```
pip install -r requirements.txt
cd client
npm install
npm run build
cd ..
python -m uvicorn api:app --port 8000
```

Terminal 2, for customer accounts:

```
cd auth-server
npm install
npm start
```

Open http://127.0.0.1:8000

While changing the React code, keep the server running and also run `npm run dev` inside `client/`. The older Streamlit screens in `views/` still work with `streamlit run app.py`.

Tests: `pip install pytest httpx`, then `python -m pytest`.

## Deploy

See [DEPLOY.md](DEPLOY.md).

## Limits

- Emails and phone numbers are not verified and there is no password reset. The old Streamlit staff screen has no login.
- No KW&SC data connection. The queue is our own.
- Not built: online payment, flow meter, in-app voice calls, SMS alerts.
- Live location works only while the driver keeps the page open. The arrival time is a straight-line estimate without traffic.
- The 30 minutes per delivery estimate is an assumption.
- Flood spot coordinates are approximate, and only some of the 19 reported spots are included.
- The IoT tank sensor shown on the website is a planned idea. It is not built.

## Credits

- Waterlogging spot names: [The Express Tribune, July 2026](https://tribune.com.pk/story/2619715/monsoon-flood-risk-looms-over-karachi), citing a KMC report.
- Forecast: [Open-Meteo](https://open-meteo.com), CC BY 4.0.
- Map data: OpenStreetMap contributors.
- Footage and photos: [Pexels](https://www.pexels.com).

## AI tools used

Claude (Anthropic) was used for research, planning and writing the code. OpenAI or Google Gemini run inside the app. Add any other tool your team used.

## Team

Add each member's name and contribution.
