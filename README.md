# 🎓 Face Attendance System

Hệ thống điểm danh sinh viên bằng nhận diện khuôn mặt, sử dụng DeepFace, FastAPI, React và Docker.

---

## 📋 Mục lục

- [Tổng quan](#tổng-quan)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Yêu cầu](#yêu-cầu)
- [Cài đặt & Chạy](#cài-đặt--chạy)
- [CI/CD](#cicd)
- [Tài khoản demo](#tài-khoản-demo)
- [Kiểm tra hệ thống](#kiểm-tra-hệ-thống)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)

---

## Tổng quan

Hệ thống cho phép giảng viên mở phiên điểm danh và nhận diện sinh viên qua webcam theo thời gian thực. 

| Thành phần | Công nghệ |
|---|---|
| Backend API | FastAPI |
| Nhận diện khuôn mặt | DeepFace (ArcFace) |
| Task queue | Celery + Redis |
| Cơ sở dữ liệu | PostgreSQL |
| Lưu trữ ảnh | MinIO |
| Vector database | Qdrant |
| Frontend | React + Vite |

---

## Kiến trúc hệ thống

Hệ thống bao gồm các dịch vụ chạy trong Docker Compose: Postgres, Redis, Qdrant, MinIO, backend (FastAPI), worker (Celery) và hai frontend (user/admin). Backend nhận các lệnh từ frontend, gửi job đến Celery để xử lý ảnh/khuôn mặt, lưu kết quả vào DB/MinIO/Qdrant, và phát event qua Redis/WebSocket.

**Ports mặc định:**

| Service | Port |
|---|---:|
| Backend API | `8000` |
| Frontend User (dev) | `5173` |
| Frontend Admin (dev) | `5174` |
| PostgreSQL | `5432` |
| Redis | `6379` |
| MinIO API | `9000` |
| MinIO Console | `9001` |
| Qdrant | `6333` |

> Ghi chú: hai frontend chạy trong container có thể expose cùng cổng nội bộ, nhưng khi ánh xạ ra host thì cần port khác nhau (5173 và 5174). Nếu muốn route cả hai qua cùng một cổng host, dùng reverse-proxy.

## Luồng xử lý chính
- Đăng ký khuôn mặt (Enrollment):
```text
  Camera / Upload
    -> `POST /students/{student_id}/register-face`
    -> MinIO (bucket `faces`)
    -> Celery `process_face_registration` (worker)
    -> DeepFace (ArcFace) extract embedding
    -> Qdrant upsert (`face_embeddings`)
    -> Redis pub/sub event
    -> Frontend realtime
```

- Điểm danh (Recognition):
```text
  Camera (webcam / IP camera)
    -> Frontend capture -> `POST /attendance/recognize` (base64)
    -> MinIO (bucket `attendance-frames`)
    -> Celery `process_attendance_frame` (worker)
    -> DeepFace extract embeddings
    -> Qdrant search (nearest vector)
    -> Worker publish -> Redis channel `session:{session_id}`
    -> Backend WebSocket `/ws/{session_id}` subscribes, upsert attendance (DB)
    -> Frontend Detection Log realtime
```
---

## Yêu cầu

- Docker và Docker Compose (Docker Desktop trên Windows là đủ)
- Git
- _(Tuỳ chọn)_ Node.js ≥ 18 và npm — nếu muốn chạy frontend ngoài Docker

---

## Cài đặt & Chạy

### 1. Clone repository

```bash
git clone https://github.com/nengoiladang/AIT3004-2-FaceRecognition face-attendance
cd face-attendance
```


### 2. Khởi động toàn bộ hệ thống

```bash
docker-compose up -d
```

Hoặc cũng có thể dùng 
```bash
docker-compose up --build -d
```

### 3. Kiểm tra trạng thái

```bash
docker-compose ps
```

Đảm bảo các service đều `Up`. Nếu `celery-worker` đang ở trạng thái `starting`, đợi thêm vài phút.


### 4. Xem log:

```bash
docker compose logs -f
```

### 5. Xem riêng log frontend-admin/frontend-user/backend:

```bash
docker compose logs -f frontend-admin
docker compose logs -f frontend-user
docker compose logs -f backend
```

### 6. Dừng hệ thống:

```bash
docker compose down
```

### 7. Nếu muốn xóa cả volume dữ liệu:

```bash
docker compose down -v
```

---

## CI/CD

### CI

File workflow: [ci.yml](.github/workflows/ci.yml)

CI chạy khi `pull_request` vào `main` và khi `push` vào `main`, `feature/**`, `fix/**`. Nó chỉ thực hiện các bước kiểm tra:

- Build frontend bằng Vite
- Kiểm tra cấu hình Docker Compose
- Build toàn bộ service image qua Docker Compose

### CD

File workflow: [cd.yml](.github/workflows/cd.yml)

CD chỉ chạy khi `push` vào `main`. Nó sẽ:

- Build image backend, frontend user, frontend admin và worker
- Push các image lên Docker Hub với tag là `${{ github.sha }}`

Chuẩn bị secrets `DOCKERHUB_USERNAME` và `DOCKERHUB_TOKEN` trong repository settings trước khi bật workflow. Nếu thiếu 2 secrets này, workflow sẽ dừng sớm với thông báo rõ ràng thay vì lỗi ở step login.

Nếu muốn push thủ công từ máy local:

```bash
docker login
DOCKERHUB_NAMESPACE=<dockerhub-username> IMAGE_TAG=latest docker compose build
DOCKERHUB_NAMESPACE=<dockerhub-username> IMAGE_TAG=latest docker compose push
```

---

## Tài khoản demo

Hệ thống tự động seed 3 tài khoản khi có thể:

| Role | Email | Mật khẩu |
|---|---|---|
| Admin | `admin@gmail.com` | `123456` |
| Giảng viên | `teacher@gmail.com` | `123456` |
| Sinh viên | `student@gmail.com` | `123456` |

Nếu tài khoản chưa xuất hiện (ví dụ Postgres chưa sẵn sàng khi backend lần đầu chạy), khởi lại backend:

```bash
docker-compose restart backend
```

---

## Kiểm tra hệ thống

### Truy cập giao diện

| Giao diện | URL | Tài khoản mẫu |
|---|---|---|
| Frontend Sinh viên | http://localhost:5173 | student@gmail.com |
| Frontend Giảng viên / Admin | http://localhost:5174 | teacher@gmail.com hoặc admin@gmail.com |
| API Docs (Swagger) | http://localhost:8000/docs | — |
| MinIO Console | http://localhost:9001 | admin123 / admin123 |

### Kiểm tra API bằng curl

```bash
# Đăng nhập
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@gmail.com","password":"123456"}'

# Root health
curl http://localhost:8000/
```

### Kiểm tra dữ liệu trong PostgreSQL

```bash
docker-compose exec postgres psql -U admin -d attendance_db \
  -c "SELECT id, email, role, status FROM users;"
```

### Vào shell container backend

```bash
docker-compose exec backend sh
```

---

## Cấu trúc thư mục

```text
face-attendance/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py          # FastAPI app, router, middleware
│   │   ├── models.py        # SQLAlchemy models
│   │   └── db.py            # Kết nối DB, helper CRUD
│   ├── routers/             # auth, attendance, classes, dashboard, sessions, settings, students, users, ws
│   ├── services/
│   │   ├── __init__.py
│   │   ├── store.py         # Logic nghiệp vụ, seed dữ liệu, token in-memory
│   │   └── settings_store.py # Đọc/ghi cấu hình hệ thống
│   ├── data/
│   │   └── system-settings.json # Cấu hình hệ thống được lưu trên đĩa
│   └── Dockerfile
├── worker/
│   ├── Dockerfile
│   └── worker.py            # Celery app, định nghĩa task
├── frontend/
│   ├── Dockerfile
│   ├── Dockerfile.admin
│   ├── Dockerfile.user
│   ├── nginx.conf
│   ├── package.json         # frontend deps
│   ├── README.md
│   ├── index.html
│   ├── vite.config.js
│   ├── public/
│   └── src/                 # React source
├── docker-compose.yml
├── requirements.txt
└── README.md
```
---
