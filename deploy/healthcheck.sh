#!/usr/bin/env bash
# Waits until the app and, through it, the sign-in server answer. Run from the project folder.
for attempt in $(seq 1 30); do
  if docker compose exec -T app python -c "
import urllib.request
for path in ('/api/stats', '/api/auth/ok'):
    urllib.request.urlopen('http://127.0.0.1:8080' + path, timeout=5)
" 2>/dev/null; then
    echo "App and sign-in are up."
    exit 0
  fi
  sleep 3
done
echo "The app did not answer. Recent logs:"
docker compose logs --tail=50 app auth
exit 1
