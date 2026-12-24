FROM node:24-slim AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM python:3.14-slim
WORKDIR /app
COPY requirements-server.txt ./
RUN pip install --no-cache-dir -r requirements-server.txt
COPY api.py auth.py booking.py services.py ./
COPY adapters/ adapters/
COPY core/ core/
COPY data/ data/
COPY --from=client /client/dist client/dist
ENV PAANI_DB=/data/paani.db SEED_DEMO=0
VOLUME /data
EXPOSE 8080
CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers", "--forwarded-allow-ips", "*"]
