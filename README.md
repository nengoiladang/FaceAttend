# 🎓 Face Attendance System

Hệ thống điểm danh sinh viên bằng nhận diện khuôn mặt, sử dụng DeepFace, FastAPI, React và Docker.

---

## 📋 Mục lục

- [Tổng quan](#tổng-quan)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Yêu cầu](#yêu-cầu)
- [Cài đặt & Chạy](#cài-đặt--chạy)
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

> Ghi chú: hai frontend chạy trong container có thể expose cùng cổng nội bộ, nhưng khi ánh xạ ra host thì cần port khác nhau (5173 và 5174). Nếu muốn cả hai dùng cùng một port host, dùng reverse-proxy (Nginx/Traefik) để route.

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
│   │   ├── main.py          # FastAPI app, router, middleware
│   │   ├── models.py        # SQLAlchemy models
│   │   └── db.py            # Kết nối DB, helper CRUD
│   ├── routers/             # auth, students, sessions, attendance, users, ws...
│   ├── services/
│   │   └── store.py         # Logic nghiệp vụ, seed dữ liệu, token in-memory
│   └── Dockerfile
├── worker/
│   ├── worker.py            # Celery app, định nghĩa task
│   └── extract_features.py  # DeepFace: trích xuất embedding
├── frontend/
│   ├── Dockerfile.user      # Dev image cho giao diện sinh viên
│   ├── Dockerfile.admin     # Dev image cho giao diện giảng viên/admin
│   └── src/                 # React source
│       └── api/             # attendanceApi, sessionApi, authApi...
    └── package.json             # frontend deps ( frontend/package.json)
├── docker-compose.yml
├── requirements.txt
└── README.md
```

> Ghi chú: project hiện chưa sử dụng Nginx mặc định; nếu muốn deploy production có thể thêm `nginx/` và cấu hình để serve static frontend.

---
