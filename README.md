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

## Tech stack

Python, Streamlit, Folium (OpenStreetMap), SQLite, Google Gemini API, Open-Meteo.

Written in a functional style: pure rules in `core/rules.py`, side effects in `adapters/`, use cases in `services.py`, screens in `views/`.

## Run it

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py
```

For Gemini, create `.streamlit/secrets.toml` (never commit it):

```
GEMINI_API_KEY = "your key"
GEMINI_MODEL = "gemini-flash-latest"
```

Without a key the app uses a default rule per problem type and says so on screen.

Tests: `pip install pytest`, then `python -m pytest`.

## Demo limits

- No login: staff and driver screens are open.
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
