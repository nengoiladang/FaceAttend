# FaceAttend · Điểm danh sinh viên bằng khuôn mặt

Giảng viên mở phiên cho một lớp và dùng webcam để xác minh từng sinh viên. Sinh viên xem lịch sử cá nhân ở cổng riêng. Hệ thống dùng **các mô hình huấn luyện sẵn**. Đăng ký ảnh tạo vector đối chiếu, không huấn luyện hay tinh chỉnh trọng số.

- [Chạy demo](#chạy-demo)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Luồng xử lý](#luồng-xử-lý)
- [Kiểm tra hệ thống](#kiểm-tra-hệ-thống)
- [Đối chiếu kiến trúc cũ, kết quả thử nghiệm và giới hạn](docs/architecture.md)

## Chạy demo

Cài Git và Docker Desktop có Compose v2, dùng Linux containers. Mở terminal tại thư mục chứa `docker-compose.yml`.

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f celery-worker
```

Lần đầu cần mạng để build MinIO từ [mã nguồn gốc](https://github.com/minio/minio), cài các thư viện CPU và tải trọng số. Đợi dòng `Face models ready` trước khi quét. Lần sau worker dùng lại trọng số trong volume. Có thể thoát màn hình log bằng Ctrl+C.

| Cổng | Vai trò | Email demo | Mật khẩu |
|---|---|---|---|
| [Quản trị](http://localhost:5174) | Quản trị viên | `admin@gmail.com` | `123456` |
| [Giảng viên](http://localhost:5174) | Giảng viên | `teacher@gmail.com` | `123456` |
| [Sinh viên](http://localhost:5173) | Sinh viên | `student@gmail.com` | `123456` |

1. Đăng nhập quản trị, mở **Sinh viên**. Tạo hồ sơ hoặc dùng sinh viên mẫu 24021811, chọn **Đăng ký ảnh** để tải tệp hoặc bấm biểu tượng camera, chụp, kiểm tra rồi chọn **Dùng ảnh này**. Dùng một ảnh chính diện JPEG/PNG đủ sáng, tối đa 8 MB và 16 megapixel. Chờ **Đã đăng ký**.
2. Mở **Phiên điểm danh** và chọn **Mở phiên** cho lớp cần thử. Cơ sở dữ liệu mới có sẵn lớp `AI-01`, một phiên đang mở và một bản nháp. Chưa có mẫu khuôn mặt hay lượt có mặt thật.
3. Vào **Điểm danh**, kiểm tra lớp và phiên, chọn **Bật camera**, cấp quyền cho trình duyệt. Bấm **Điểm danh** hoặc bật **Tự động**. Mỗi lượt chỉ một người trong khung.
4. Nhìn thẳng, quay nhẹ sang hướng mũi tên rồi nhìn thẳng trở lại. Giữ từng tư thế đến khi chỉ dẫn đổi. Giao diện báo thiếu sáng, ảnh mờ, sai động tác hoặc chưa khớp. Chế độ tự động chờ kết quả rồi mới bắt đầu lượt mới.
5. Kiểm tra **Lịch sử** và **Tổng quan** của sinh viên. Tài khoản sinh viên mẫu liên kết với hồ sơ 24021811. Đóng phiên khi kết thúc.

**Nâng cấp từ bản cũ** — đăng ký lại ảnh để tạo vector theo cách căn chỉnh và chuẩn hóa mới. Qdrant chỉ tìm các mẫu có `pipeline=yunet-arcface-v1`. Upsert dùng lại UUID của sinh viên. Nếu trước đây dùng volume ẩn danh hoặc lưu dữ liệu trong container, hãy sao lưu và di chuyển dữ liệu trước khi tạo lại stack. Các volume có tên mới không tự nhập dữ liệu cũ.

## Kiến trúc hệ thống

| Dịch vụ | Cổng localhost | Trách nhiệm |
|---|---|---|
| frontend-user | 5173 | React + Vite, lịch sử cá nhân |
| frontend-admin | 5174 | Cùng mã React, giảng viên và quản trị |
| backend | 8000 | FastAPI, xác thực, quản lý lớp/phiên, thử thách, WebSocket và [Swagger](http://localhost:8000/docs) |
| celery-worker | Nội bộ | Xử lý ảnh, tìm kiếm và ghi kết quả vào PostgreSQL |
| postgres | 5432 | Tài khoản, sinh viên, lớp, phiên, điểm danh |
| redis | 6379 | Broker Celery, thử thách, kết quả ngắn hạn và Pub/Sub |
| minio | 9000, 9001 | Hai bucket `faces` và `attendance-frames`. [Console](http://localhost:9001) dùng `admin123` / `admin123` khi demo |
| qdrant | 6333 | Collection `face_embeddings`, 512 chiều, khoảng cách cosine |

[Compose](docker-compose.yml) chỉ mở cổng trên máy cục bộ. [Backend](backend/app/main.py) và [worker](worker/worker.py) dùng chung lớp truy cập PostgreSQL. **Worker ghi trước khi phát sự kiện**, nên lượt hợp lệ được lưu kể cả lúc trình duyệt mất kết nối. [Sơ đồ tuần tự và các điểm khác với thiết kế ban đầu](docs/architecture.md) mô tả chi tiết.

## Luồng xử lý

### Đăng ký

`POST /students/{student_id}/register-face` nhận multipart `file`, lưu ảnh vào MinIO, cập nhật trạng thái chờ và gửi task `process_face_registration`. Worker kiểm tra chất lượng, tạo vector, upsert Qdrant, ghi trạng thái vào PostgreSQL rồi công bố `face-registration:{job_id}`. Giao diện tra cứu theo job. `GET /students/{student_id}/face-status` cho biết trạng thái hồ sơ.

### Điểm danh

1. `POST /attendance/challenge` nhận `classId`, `sessionId` và trả về `challengeId`, `direction`, `expiresIn`. Redis lưu thử thách 30 giây, ràng buộc với người đăng nhập, lớp và phiên.
2. `POST /attendance/recognize` nhận hai ID trên, `challengeId` và `images` gồm đúng ba JPEG base64 theo thứ tự. API tiêu thụ mã một lần, từ chối khung trùng hệt và chuỗi byte đã dùng trong 5 phút. HTTP 202 kèm `job_id` chỉ xác nhận đã xếp hàng.
3. [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) tìm mặt và năm mốc. Khi thiếu sáng, worker thử phát hiện lại với ảnh bù sáng. Vùng mặt được căn chỉnh, tăng sáng có giới hạn và cân bằng tương phản cục bộ. Ảnh quá tối, mờ, quá nhỏ hoặc có nhiều mặt bị từ chối.
4. Độ lệch mũi so với trục hai mắt phải tương ứng với chuyển động được yêu cầu. [MiniFASNet](https://github.com/minivision-ai/Silent-Face-Anti-Spoofing) kiểm tra cả hai ảnh chính diện gốc. [DeepFace ArcFace](https://github.com/serengil/deepface) kiểm tra tính nhất quán của cùng một người qua ba khung. Cả hai ảnh chính diện phải khớp cùng một mẫu Qdrant, vượt ngưỡng và đủ cách biệt với ứng viên thứ hai.
5. Worker kiểm tra lại phiên đang mở, đúng lớp, mẫu còn hiệu lực và điều kiện ghi trùng. Kết quả được lưu tạm trong Redis 5 phút và phát qua `session:{session_id}`. Giao diện nghe `/ws/{session_id}` và có thể tra `GET /attendance/jobs/{job_id}` khi lỡ sự kiện.
6. Worker dọn các khung tạm sau khi xử lý. Tùy cấu hình, giữ tối đa một ảnh thành công hoặc một ảnh chưa khớp sau bước xác minh. Ảnh bị từ chối ở bước kiểm tra người thật được dọn kể cả khi bật lưu ảnh chưa biết.

### Cấu hình

[system-settings.json](backend/data/system-settings.json) được mount vào backend. Quản trị viên có thể thay đổi ở **Cài đặt**. `confidenceThreshold` là ngưỡng tương đồng cosine, không biểu thị xác suất đúng. `duplicatePrevention` giới hạn một lượt có mặt mỗi sinh viên mỗi phiên. Khi tắt, `recognitionCooldown` giới hạn tần suất ghi lại. Bảng trực tiếp đếm sinh viên phân biệt. `autoCaptureInterval` tính từ lúc xử lý xong. `maxFacesPerFrame` được giữ để tương thích cấu hình cũ, xác minh luôn yêu cầu đúng một người.

## Kiểm tra hệ thống

```bash
docker compose logs --tail 80 backend celery-worker
docker compose exec postgres psql -U admin -d attendance_db -c "SELECT student_code, face_status FROM students;"
docker compose exec postgres psql -U admin -d attendance_db -c "SELECT session_id, student_id, status, recognized_at FROM attendance;"
docker compose down
```

Dùng `docker compose down` để giữ volume. Chỉ dùng tùy chọn `-v` khi chủ động muốn xóa cả dữ liệu và trọng số. Sau khi sửa mã, chạy lại `docker compose up -d --build`.

Kiểm thử nhanh với Python 3.11+ và Node 20.19+ từ thư mục gốc, không tải mô hình.

```bash
python -m pip install -r backend/requirements.txt numpy opencv-python-headless
python -m unittest discover -s tests -v
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run build
```

Muốn đo độ ổn định vector trên ảnh của mình, dùng môi trường Python riêng đã cài `requirements.txt` ở gốc và chạy `python tests/compare_lighting.py duong-dan-anh.jpg`. Script không ghi điểm danh. Xem [phương pháp, kết quả và kịch bản thử webcam](docs/architecture.md#kiểm-chứng-và-giới-hạn).

## CI/CD

[CI](.github/workflows/ci.yml) chạy khi mở PR vào main hoặc push vào `main`, `feature/**` và `fix/**`. Quy trình kiểm tra Python, ESLint, Vite, cấu hình Compose và build image. [CD](.github/workflows/cd.yml) khi push main sẽ build bốn image ứng dụng gồm backend, worker, frontend-admin và frontend-user rồi đẩy lên GHCR với tag latest và SHA.

## Phạm vi demo

Dùng webcam qua localhost. Chưa tích hợp camera IP hoặc RTSP. Điểm danh bằng thử thách và MiniFASNet giảm rủi ro dùng ảnh tĩnh. Video phát lại, camera ảo và giả mạo tinh vi vẫn cần đối soát. Tài khoản mẫu, mật khẩu lưu trực tiếp, token trong bộ nhớ và quyền quản trị là cấu hình thử nghiệm. Chỉ dùng dữ liệu được phép và kiểm tra chính sách lưu ảnh trước khi thử với lớp thật.
