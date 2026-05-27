FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Cài đặt các thư viện hệ thống cần thiết cho OpenCV xử lý ảnh
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgl1 \
    libsm6 \
    libxext6 \
    libxrender1 \
    libxcb1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Nâng cấp pip và cài đặt toàn bộ thư viện cần thiết cho file worker.py của bạn
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir celery redis minio qdrant-client deepface tensorflow tf-keras

# Copy code của thư mục worker vào container lúc build
COPY worker /app/worker

WORKDIR /app/worker

CMD ["celery", "-A", "worker:celery_app", "worker", "--loglevel=info", "--hostname=face-worker@%h"]