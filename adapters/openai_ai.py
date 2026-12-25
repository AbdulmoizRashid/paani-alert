"""The same two AI jobs as adapters/gemini.py, done by OpenAI."""
import base64

from adapters.gemini import PROMPT, parse_rating
from core.rules import fallback_urgency


def _client(api_key):
    from openai import OpenAI

    return OpenAI(api_key=api_key, timeout=20, max_retries=1)


def rate_photo(api_key, model, kind, photo, mime="image/jpeg"):
    if not api_key or not photo:
        return fallback_urgency(kind)
    try:
        image = f"data:{mime};base64,{base64.b64encode(photo).decode()}"
        response = _client(api_key).chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": [{"type": "text", "text": PROMPT.format(kind=kind)},
                                                   {"type": "image_url", "image_url": {"url": image}}]}],
            response_format={"type": "json_object"},
        )
        return parse_rating(response.choices[0].message.content)
    except Exception as error:  # demo must keep working without the API
        print(f"OpenAI failed: {type(error).__name__}")
        return fallback_urgency(kind)


def chat(api_key, model, instructions, messages):
    """messages: [(role, text)] with role "user" or "bot". Return the reply, or None on any failure."""
    try:
        history = [{"role": "assistant" if role == "bot" else "user", "content": text} for role, text in messages]
        response = _client(api_key).chat.completions.create(
            model=model, messages=[{"role": "system", "content": instructions}, *history])
        return (response.choices[0].message.content or "").strip() or None
    except Exception as error:
        print(f"OpenAI chat failed: {type(error).__name__}")  # the message can echo part of the key
        return None
