# Paani Alert

Report water problems in Karachi, track the fix, and prove that a tanker really arrived.

CodeStorm Karachi, Hack Day 2026. Track: Paani Alert.

## Problem

Water problems go unreported, streets flood before anyone is warned, and tanker orders can be marked delivered without the customer agreeing.

## What it does

- **Report:** a leak, flooded street, open manhole, sewage overflow or wire in water, with photo and location. Gemini rates urgency from 1 to 5.
- **Map:** new, in progress, fixed. A report is fixed only after staff send a new photo and a neighbour confirms.
- **Tanker:** shows your place in the queue. The order closes only with your delivery code.
- **Flood warning:** uses the rain forecast and known waterlogging spots.

## Two sides

- **Website** (`/`): services, live flood alerts, report tracking.
- **User side** (`/app`): register with phone and password, then report a problem, book a water container, see and add flood warnings.
- **Service side** (`/service`): password login. See reports with customer details, add container providers and available times, assign and close orders, publish and verify warnings.

Set the service password in `.streamlit/secrets.toml` (never commit it): `SERVICE_PASSWORD = "..."`

## Bookings, drivers and complaints

- **Booking:** map pin, delivery window, timeline, late alert, price and printable receipt.
- **Driver side** (`/driver`): the service team creates the account. Start the trip, share live location, chat, give a new time, close with the customer's code.
- **Complaints:** from a booking, with category, text, voice note or photo. Priority sets the target times; only the person who complained can close it.

| Priority | Categories | First answer | Solved |
|---|---|---|---|
| High | Dirty water | 30 min | 4 hours |
| Medium | Late, less water, behaviour | 4 hours | 24 hours |
| Normal | Overcharged, other | 24 hours | 3 days |

Not built: online payment, flow meter, in-app voice calls, SMS alerts. Live location works only while the driver keeps the page open, and phones need HTTPS for location and microphone. The arrival time is a straight-line estimate without traffic.

## Tech stack

React, Vite, Tailwind CSS and Leaflet (OpenStreetMap) for the web app, built from our Stitch design. FastAPI, SQLite, Google Gemini API and Open-Meteo behind it.

Written in a functional style: pure rules in `core/rules.py`, side effects in `adapters/`, use cases in `services.py`, HTTP API in `api.py`, screens in `client/src/`.

## Run it

Needs Python and Node.js.

```
pip install -r requirements.txt
cd client
npm install
npm run build
cd ..
python -m uvicorn api:app --port 8000
```

Customer accounts use Better Auth, which runs next to it. In a second terminal:

```
cd auth-server
npm install
npm start
```

It reads `.env` in the project folder: `BETTER_AUTH_SECRET` (32+ random characters) and, for the dashboard, `BETTER_AUTH_API_KEY`.

Open http://127.0.0.1:8000

While changing the React code, keep the server running and also run `npm run dev` inside `client/`.

The older Streamlit screens in `views/` still work with `streamlit run app.py`.

For Gemini, create `.streamlit/secrets.toml` (never commit it):

```
GEMINI_API_KEY = "your key"
GEMINI_MODEL = "gemini-flash-latest"
```

Without a key the app uses a default rule per problem type and says so on screen.

Tests: `pip install pytest`, then `python -m pytest`.

## Demo limits

- Emails and phone numbers are not verified and there is no password reset. The old Streamlit staff screen has no login.
- No KWSC data connection. The queue is our own.
- The 30 minutes per delivery estimate is an assumption.
- Flood spot coordinates are approximate, and only some of the 19 reported spots are included.
- Data is stored in SQLite and can reset on free hosting. Sample reports are labelled.
- The IoT tank sensor is a future idea. It is not built.

## Credits

- Waterlogging spot names: [The Express Tribune, July 2026](https://tribune.com.pk/story/2619715/monsoon-flood-risk-looms-over-karachi), citing a KMC report.
- Forecast: [Open-Meteo](https://open-meteo.com), CC BY 4.0.
- Map data: OpenStreetMap contributors.

## AI tools used

Claude (Anthropic) was used for research, planning and writing the code. Google Gemini rates report photos inside the app. Add any other tool your team used.

## Team

Add each member's name and contribution.

## Deploy

See [DEPLOY.md](DEPLOY.md).
