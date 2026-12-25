"""Customer sign-in lives in the Better Auth server (auth-server/). This talks to it."""
import os

import requests
from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

AUTH_URL = os.environ.get("AUTH_URL", "http://127.0.0.1:3000")
# Not copied between the two connections.
SKIP = {"host", "content-length", "connection", "content-encoding", "transfer-encoding", "set-cookie",
        "x-forwarded-for", "accept-encoding"}

router = APIRouter()


def forwardable(headers):
    return {k: v for k, v in headers.items() if k.lower() not in SKIP}


def call(method, path, headers, body=None, query=""):
    try:
        return requests.request(method, f"{AUTH_URL}/api/auth/{path}", headers=headers, data=body,
                                params=query, timeout=10, allow_redirects=False)
    except requests.RequestException:
        raise HTTPException(503, "Sign-in is not available right now. Try again shortly.")


def session_user(headers):
    """The signed-in Better Auth account for this request, or None."""
    if not headers.get("cookie"):
        return None
    response = call("GET", "get-session", forwardable(headers))
    data = response.json() if response.ok else None
    return data["user"] if data else None


@router.api_route("/api/auth/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def proxy(path: str, request: Request):
    """Same origin for the browser, so the session cookie just works."""
    headers = forwardable(request.headers) | {"x-forwarded-for": request.client.host}
    body = await request.body()
    upstream = await run_in_threadpool(call, request.method, path, headers, body, request.url.query)
    response = Response(upstream.content, upstream.status_code)
    for name, value in upstream.headers.items():
        if name.lower() not in SKIP:
            response.headers[name] = value
    for cookie in upstream.raw.headers.getlist("Set-Cookie"):
        response.headers.append("Set-Cookie", cookie)
    return response
