# Đối chiếu kiến trúc FaceAttend với bản mô tả ban đầu

## Kết luận

Bản ban đầu có đủ tám dịch vụ trong Compose. Luồng điểm danh phụ thuộc vào trình duyệt, đăng ký chưa cập nhật trạng thái cuối và cấu hình build chưa nhất quán. Bản hiện tại vẫn dùng tám dịch vụ, với một thay đổi có chủ đích so với sơ đồ cũ. **Worker ghi PostgreSQL trước khi phát sự kiện.** WebSocket chỉ chuyển kết quả đã xử lý đến trình duyệt.

| Hạng mục | Phát hiện khi đọc mã cũ | Bản hiện tại và vị trí kiểm tra |
|---|---|---|
| Đóng gói | Compose build worker bằng Dockerfile của API rồi phụ thuộc vào bind mount toàn repo. CD chỉ build một frontend. | [Compose](../docker-compose.yml) dùng [image worker](../worker/Dockerfile) chứa mã xử lý và lớp truy cập DB. [CD](../.github/workflows/cd.yml) dùng hai Dockerfile React tương ứng. |
| Khởi động và dữ liệu | DB có thể chưa sẵn sàng khi seed. Mỗi lần nạp module ghi lại dữ liệu mẫu, kể cả một lượt có mặt giả. Chưa có volume đặt tên cho dữ liệu chính. | PostgreSQL có healthcheck. [Lifespan](../backend/app/main.py) chỉ seed lớp, phiên và sinh viên vào cơ sở mới. PostgreSQL, MinIO, Qdrant và trọng số có volume riêng. |
| Đăng ký | Worker phát kết quả lên Redis nhưng không có bên cập nhật trạng thái. Giao diện có thể chờ mãi. | [Worker](../worker/worker.py) cập nhật trạng thái sau upsert. [Trang sinh viên](../frontend/src/pages/StudentsPage.jsx) tra kết quả theo job và có thể chụp webcam hoặc tải ảnh mới cho hồ sơ có sẵn. |
| Tính toàn vẹn | Một yêu cầu chỉ cần ảnh và hai ID tồn tại. Thiếu token có thể mặc định thành admin. Email chưa đăng ký có thể tự tạo tài khoản theo tên. | [Xác thực](../backend/services/store.py) kiểm tra tài khoản và vai trò. [API](../backend/routers/attendance.py) yêu cầu phiên ACTIVE đúng lớp, thử thách một lần và ba ảnh. [Khi ghi](../backend/app/recognition.py) kiểm tra lại phiên, sinh viên và mẫu đăng ký. |
| Ghi điểm danh | Mỗi kết nối xử lý cả sự kiện đơn và batch. Không có kết nối thì mất bản ghi, nhiều kết nối có thể ghi nhiều lần. Lỗi DB bị bỏ qua. | Một giao dịch có khóa hàng, ID bản ghi theo job. [WebSocket](../backend/routers/ws.py) không ghi dữ liệu. Cho phép hoặc chặn các lượt khác nhau theo cấu hình. |
| Nhận diện | Detector OpenCV mặc định, lấy khuôn mặt đầu để đăng ký. Webcam gửi ảnh đã lật. Chỉ dùng kết quả gần nhất của một khung. | [Xử lý ảnh](../worker/vision.py) căn chỉnh 5 điểm, bù sáng, kiểm tra chuyển động và MiniFASNet, đối chiếu danh tính nhiều khung. Giao diện chỉ lật bản xem trước. |
| Camera và giao diện | Tài liệu phụ cũ gợi ý camera IP, sinh viên tự quét, API đồng bộ có tiền tố /api và một AI service HTTP. | [Định tuyến](../frontend/src/routes/AppRoutes.jsx) dành webcam cho giảng viên và quản trị. Sinh viên xem dữ liệu cá nhân. API nhận tác vụ bất đồng bộ trực tiếp ở cổng 8000. Không có RTSP, Nginx hay AI HTTP độc lập. |

## Trình tự xử lý

```mermaid
sequenceDiagram
    participant UI as React 5174
    participant API as FastAPI
    participant R as Redis
    participant M as MinIO
    participant W as Celery worker
    participant V as Qdrant
    participant DB as PostgreSQL
    UI->>API: POST /attendance/challenge
    API->>DB: Xác thực, kiểm tra lớp và phiên
    API->>R: Lưu hướng gắn với người dùng, lớp, phiên (30 giây)
    API-->>UI: challengeId và hướng trái hoặc phải
    UI->>API: POST /attendance/recognize với ba ảnh JPEG
    API->>R: GETDEL thử thách, chặn lặp cả chuỗi
    API->>M: Lưu ba khung hình
    API->>R: Gửi task và cấu hình qua Celery
    API-->>UI: HTTP 202 và job_id
    R->>W: process_attendance_frame
    W->>M: Đọc ảnh
    W->>W: YuNet, tư thế, MiniFASNet, ArcFace
    W->>V: Tìm hai ứng viên cho mỗi ảnh chính diện
    W->>DB: Kiểm tra lại và ghi nếu hợp lệ
    W->>R: Lưu kết quả 5 phút và phát session:{id}
    R->>API: Pub/Sub
    API-->>UI: WebSocket /ws/{id}
    opt Lỡ sự kiện
        UI->>API: GET /attendance/jobs/{job_id}
        API->>R: Tra kết quả
        API-->>UI: Trạng thái và kết quả
    end
```

Luồng trên mô tả trường hợp khớp. Nếu một bước kiểm tra thất bại, worker trả mã lỗi, bỏ qua các bước nhận diện tiếp theo và không ghi điểm danh. Nếu sự kiện Redis bị mất sau khi giao dịch đã commit, tải lại phiên để lấy bản ghi từ PostgreSQL.

## Kiểm chứng và giới hạn

- Đã kiểm tra bằng Docker cục bộ với đăng ký ảnh, trạng thái hoàn tất trong PostgreSQL, tìm kiếm Qdrant, chặn ảnh tĩnh đã thay đổi độ sáng, chặn phát lại, nhận sự kiện WebSocket và tra cứu kết quả theo job. Tình huống khớp hợp lệ trong [kiểm thử tự động](../tests/test_recognition.py) dùng kết quả mô hình giả lập để kiểm tra logic ghi độc lập với trình duyệt.
- So sánh bằng [thử nghiệm ánh sáng](../tests/compare_lighting.py) trên một ảnh mẫu có sẵn trong Matplotlib. Mỗi mức sáng nhân giá trị điểm ảnh rồi mã hóa JPEG chất lượng 91. Đo cosine với ảnh gốc của từng cách xử lý. Đây là phép đo độ ổn định của vector trên một ảnh, chưa đo tỷ lệ nhận đúng người, nhận nhầm hoặc chống giả mạo.

| Hệ số sáng | Cách cũ | Cách mới |
|---|---:|---:|
| 1,00 | 1,000 | 1,000 |
| 0,55 | 0,976 | 0,929 |
| 0,35 | 0,939 | 0,965 |
| 0,25 | 0,917 | 0,941 |
| 0,12 | Không phát hiện | Yêu cầu thêm ánh sáng |

### Kiểm tra bằng webcam trước khi dùng trong lớp

1. Đăng ký ảnh chính diện có sự đồng ý của người thử. Thử người đã đăng ký và người chưa đăng ký trong phòng sáng, sáng yếu và ngược sáng. Ghi riêng số lượt đúng, nhầm, bị từ chối và thời gian chờ.
2. Thử một người nhìn thẳng, quay nhẹ sang hướng được yêu cầu khoảng 20–30 độ, giữ đến khi đổi hướng dẫn rồi nhìn thẳng lại. Thử cả hai hướng, kính và các khoảng cách. Không giảm ngưỡng dựa trên một ảnh mẫu.
3. Thử ảnh in, ảnh trên điện thoại, dịch chuyển hoặc nghiêng ảnh, phát lại video, hai người cùng khung và đổi người giữa lượt. Đối chiếu lịch sử thực tế sau từng lần. MiniFASNet có thể cho qua một ảnh tĩnh, vì vậy luôn kiểm tra thêm chuyển động.
4. Mở cùng phiên ở hai tab. Thử đóng một tab sau HTTP 202, sau đó thử đóng phiên khi đang xử lý. Xác nhận cùng một job không ghi hai lần, phiên đã đóng không nhận kết quả muộn và sinh viên ngoài lớp không được ghi.
5. Tách riêng dữ liệu hiệu chỉnh và dữ liệu đánh giá. Thử thách chỉ có hai hướng và camera RGB không chứng thực nguồn video. Video được chuẩn bị trước, camera ảo hoặc nội dung tổng hợp vẫn là rủi ro. Cần có quy trình giảng viên đối soát các trường hợp bị từ chối.

Token hiện nằm trong bộ nhớ một tiến trình API. Thông tin đăng nhập mẫu và mật khẩu lưu trực tiếp chỉ phù hợp môi trường demo cục bộ. Trước triển khai thực cần bỏ tài khoản mẫu, băm mật khẩu, dùng HTTPS, giới hạn quyền theo lớp, quy định thời hạn lưu ảnh và dọn ảnh tạm còn sót khi dịch vụ dừng đột ngột.
