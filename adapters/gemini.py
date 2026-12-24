"""Ask Gemini to rate a report photo. Any failure falls back to the default rule."""
import json

from core.rules import fallback_urgency

PROMPT = (
    "You triage civic water reports in Karachi. The citizen says this is: {kind}. "
    "Look at the photo and reply with JSON only: "
    '{{"urgency": <integer 1 to 5>, "reason": "<one short sentence>"}}. '
    "5 means immediate danger to life. If the photo does not show the problem, use 1 and say so."
)


def parse_rating(text):
    data = json.loads(text)
    urgency = max(1, min(5, int(data["urgency"])))
    return {"urgency": urgency, "reason": str(data["reason"])[:200], "by_ai": True}


def rate_photo(api_key, model, kind, photo, mime="image/jpeg"):
    if not api_key or not photo:
        return fallback_urgency(kind)
    try:
        from google import genai
        from google.genai import types

        response = genai.Client(api_key=api_key).models.generate_content(
            model=model,
            contents=[types.Part.from_bytes(data=photo, mime_type=mime), PROMPT.format(kind=kind)],
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        return parse_rating(response.text)
    except Exception as error:  # demo must keep working without the API
        print(f"Gemini failed: {error}")
        return fallback_urgency(kind)
