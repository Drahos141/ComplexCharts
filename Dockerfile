# syntax=docker/dockerfile:1
# ---------- Stage 1: build the React frontend ----------
FROM node:24-alpine AS web
WORKDIR /web
# Optional extra root CAs (e.g. antivirus / corporate TLS inspection). See certs/README.md
COPY certs/ /certs/
COPY frontend/package.json frontend/package-lock.json ./
RUN if ls /certs/*.crt >/dev/null 2>&1; then cat /certs/*.crt > /tmp/extra-ca.pem; export NODE_EXTRA_CA_CERTS=/tmp/extra-ca.pem; fi; \
    npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- Stage 2: Python API + static SPA ----------
FROM python:3.12-slim
ARG WITH_CHRONOS=0
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_ROOT_USER_ACTION=ignore \
    SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt \
    REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt \
    PIP_CERT=/etc/ssl/certs/ca-certificates.crt \
    ENABLE_CHRONOS=${WITH_CHRONOS} \
    HF_HOME=/app/.hf \
    STATIC_DIR=/app/static
WORKDIR /app

COPY certs/ /usr/local/share/ca-certificates/extra/
RUN update-ca-certificates >/dev/null 2>&1 || true

COPY backend/requirements.txt .
RUN pip install -r requirements.txt && \
    if [ "$WITH_CHRONOS" = "1" ]; then \
      pip install torch --index-url https://download.pytorch.org/whl/cpu && \
      pip install "chronos-forecasting>=1.5" && \
      python -c "from chronos import BaseChronosPipeline; BaseChronosPipeline.from_pretrained('amazon/chronos-bolt-tiny')"; \
    fi

COPY backend/app ./app
COPY --from=web /web/dist ./static

RUN useradd --create-home --uid 10001 appuser && chown -R appuser /app
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)" || exit 1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
