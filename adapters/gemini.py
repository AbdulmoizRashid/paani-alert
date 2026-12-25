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

        client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=12_000))
        response = client.models.generate_content(
            model=model,
            contents=[types.Part.from_bytes(data=photo, mime_type=mime), PROMPT.format(kind=kind)],
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        return parse_rating(response.text)
    except Exception as error:  # demo must keep working without the API
        print(f"Gemini failed: {error}")
        return fallback_urgency(kind)


def chat(api_key, model, instructions, messages):
    """messages: [(role, text)] with role "user" or "bot". Return the reply, or None on any failure."""
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=12_000))
        response = client.models.generate_content(
            model=model,
            contents=[types.Content(role="model" if role == "bot" else "user", parts=[types.Part(text=text)])
                      for role, text in messages],
            config=types.GenerateContentConfig(system_instruction=instructions, temperature=0.3),
        )
        return (response.text or "").strip() or None
    except Exception as error:
        print(f"Gemini chat failed: {error}")
        return None
