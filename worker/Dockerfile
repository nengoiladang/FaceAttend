FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/backend \
    OMP_NUM_THREADS=2 TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libgl1 libsm6 libxext6 libxrender1 libxcb1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
COPY requirements.txt .
# Keep legacy MiniFASNet checkpoints compatible with weights-only loading.
RUN --mount=type=cache,target=/root/.cache/pip pip install --index-url https://download.pytorch.org/whl/cpu 'torch==2.14.0'
RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt
COPY backend/app /app/backend/app
COPY worker /app/worker
WORKDIR /app/worker
CMD ["celery", "-A", "worker:celery_app", "worker", "--pool=solo", "--loglevel=info", "--hostname=face-worker@%h"]
