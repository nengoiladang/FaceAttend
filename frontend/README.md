# FaceAttend · React + Vite

Xem [README chính](../README.md) và [đối chiếu kiến trúc](../docs/architecture.md) để chạy demo. Cổng 5174 cho giảng viên và quản trị viên, cổng 5173 cho sinh viên xem lịch sử. Cả hai dùng chung mã trong `src`. Các nút tài khoản mẫu được lọc theo `VITE_VISIBLE_ROLES`. Backend kiểm tra token và vai trò khi xử lý yêu cầu.

## Phát triển cục bộ

Chạy các lệnh sau trong thư mục `frontend` với Node 20.19+ khi backend đã hoạt động và cổng 5173 còn trống. Nếu dùng Compose cho hai giao diện, chạy `docker compose up -d --build` từ gốc sau khi sửa mã.

```bash
npm ci
npm run lint
npm run build
npm run dev
```

`VITE_API_BASE_URL` mặc định là `http://localhost:8000`. Các đường dẫn thật có trong [Swagger](http://localhost:8000/docs). Gửi token Bearer cho các API nghiệp vụ và query token khi bắt tay WebSocket. Trang điểm danh thực hiện tuần tự các bước sau.

1. Lấy `GET /sessions/active`, chọn phiên rồi kết nối `/ws/{session_id}`. Tải lại lịch sử khi kết nối lại.
2. Người dùng bật webcam, bắt đầu quét. `POST /attendance/challenge` nhận `{classId, sessionId}` và trả về `{challengeId, direction, expiresIn}`.
3. Gửi `POST /attendance/recognize` với `{classId, sessionId, challengeId, images}`. Mảng images chứa ba JPEG base64 theo thứ tự chính diện, quay đầu, chính diện.
4. Đợi sự kiện `RECOGNITION_SUCCESS` hoặc `RECOGNITION_FAILED` có `jobId` khớp `job_id` từ HTTP 202. Nếu lỡ sự kiện, đọc `GET /attendance/jobs/{job_id}`.

Đăng ký qua `POST /students/{student_id}/register-face` dùng multipart trường `file`. Có thể đăng ký lại trực tiếp trong danh sách sinh viên.

---

<details>
<summary>Bản đề xuất ban đầu, lưu tham khảo. Các ví dụ API đồng bộ, tiền tố /api và AI service bên dưới đã lỗi thời.</summary>

Frontend cho hệ thống điểm danh bằng nhận diện khuôn mặt realtime.

Dự án frontend được xây dựng bằng:

```text
React + Vite + JavaScript + TailwindCSS + Axios + React Router DOM
````

Frontend hiện hỗ trợ hai nhóm giao diện chính:

```text
1. Frontend người dùng:
   - Điểm danh bằng camera realtime
   - Chụp ảnh từ webcam
   - Gửi ảnh lên backend/AI
   - Hiển thị kết quả nhận diện

2. Frontend quản trị:
   - Đăng nhập / đăng xuất
   - Phân quyền theo role
   - Quản lý sinh viên
   - Quản lý người dùng và quyền
   - Quản lý phiên điểm danh
   - Cấu hình hệ thống
   - Xem lịch sử điểm danh
   - Xem dashboard thống kê
```

---

# 1. Cách chạy frontend

## 1.1. Cài dependencies

```bash
npm install
```

## 1.2. Tạo file `.env`

Tạo file `.env` ở thư mục gốc frontend, ngang hàng với `package.json`.

```env
VITE_API_BASE_URL=http://localhost:8000
```

Nếu backend chạy port khác thì sửa lại.

Ví dụ:

```env
VITE_API_BASE_URL=http://localhost:8000
```

## 1.3. Chạy frontend

```bash
npm run dev
```

Frontend mặc định chạy ở:

```text
http://localhost:5173
```

### Chạy frontend bằng Docker image

Nếu chạy image frontend bằng Docker thay vì Vite dev server, hãy truyền API URL lúc khởi động container:

```bash
docker run --rm -p 5173:5173 -e VITE_API_BASE_URL=http://localhost:8000 ghcr.io/<owner>/face-attendance-frontend-user:<tag>
```

Nếu bạn chạy image admin:

```bash
docker run --rm -p 5174:5174 -e VITE_API_BASE_URL=http://localhost:8000 ghcr.io/<owner>/face-attendance-frontend-admin:<tag>
```

## 1.4. Build production

```bash
npm run build
```

---

# 2. File môi trường

Không push file `.env` lên GitHub.

Frontend chỉ push file mẫu:

```text
.env.example
```

Nội dung:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Khi dùng Docker Compose, biến này thường được truyền ở file compose hoặc ở lệnh `docker run`, nên file `.env` chỉ cần dùng cho chạy local ngoài Docker.

Partner khi clone project thì copy:

```bash
cp .env.example .env
```

Rồi sửa URL backend nếu cần.

---

# 3. Cấu trúc frontend hiện tại

```text
src/
├── api/
│   ├── axios.js
│   ├── authApi.js
│   ├── attendanceApi.js
│   ├── studentApi.js
│   ├── userApi.js
│   ├── settingsApi.js
│   ├── sessionApi.js
│   ├── historyApi.js
│   └── dashboardApi.js
│
├── components/
│   ├── CameraView.jsx
│   ├── CaptureButton.jsx
│   ├── CapturedImage.jsx
│   ├── RecognitionResult.jsx
│   └── AttendanceList.jsx
│
├── layouts/
│   └── MainLayout.jsx
│
├── pages/
│   ├── LoginPage.jsx
│   ├── DashboardPage.jsx
│   ├── AttendancePage.jsx
│   ├── StudentsPage.jsx
│   ├── UsersPage.jsx
│   ├── SettingsPage.jsx
│   ├── SessionsPage.jsx
│   └── HistoryPage.jsx
│
├── routes/
│   ├── AppRoutes.jsx
│   ├── ProtectedRoute.jsx
│   ├── AdminRoute.jsx
│   ├── RoleRoute.jsx
│   └── DefaultRedirect.jsx
│
├── utils/
│   └── authStorage.js
│
├── App.jsx
├── main.jsx
└── index.css
```

---

# 4. Các tính năng frontend đã làm

## 4.1. Login / Logout

Frontend có trang:

```text
/login
```

Sau khi đăng nhập thành công, frontend lưu:

```text
token
user
role
```

vào `localStorage`.

Token sẽ được tự động gắn vào header khi gọi API:

```http
Authorization: Bearer <token>
```

Logic này nằm trong:

```text
src/api/axios.js
```

---

## 4.2. Phân quyền theo role

Frontend hiện hỗ trợ các role:

```text
admin
teacher
student
```

Quyền frontend hiện tại:

```text
admin:
- Dashboard
- Attendance
- Students
- Users
- Sessions
- History
- Settings

teacher:
- Attendance
- Sessions nếu được bật
- History

student:
- Attendance
```

Sidebar sẽ tự ẩn các menu mà role hiện tại không có quyền dùng.

Ví dụ:

```text
student không thấy Dashboard, Users, Students, Settings, History.
```

Ngoài việc ẩn menu, route cũng được bảo vệ. Nếu user gõ URL trực tiếp vào trang không có quyền thì sẽ bị chuyển về `/attendance` hoặc `/login`.

---

## 4.3. AttendancePage

Trang:

```text
/attendance
```

Chức năng:

```text
- Mở webcam
- Hiển thị camera realtime
- Chụp frame thủ công
- Tự động chụp frame theo interval
- Gửi ảnh base64 lên backend
- Nhận kết quả nhận diện
- Hiển thị sinh viên được điểm danh
- Tránh hiển thị trùng sinh viên trong danh sách frontend
- Hiển thị lỗi nếu không có session active hoặc backend lỗi
```

Frontend gửi ảnh cho backend qua API:

```http
POST /api/attendance/recognize
```

---

## 4.4. StudentsPage

Trang:

```text
/students
```

Chức năng:

```text
- Thêm sinh viên
- Nhập studentId, fullName, classId, email
- Upload ảnh khuôn mặt dạng base64
- Xem danh sách sinh viên
- Xóa sinh viên
```

Trang này phục vụ việc đăng ký dữ liệu khuôn mặt ban đầu cho AI.

---

## 4.5. UsersPage

Trang:

```text
/users
```

Chức năng:

```text
- Thêm người dùng hệ thống
- Gán role: admin / teacher / student
- Xem danh sách user
- Tìm kiếm user theo tên/email
- Lọc theo role
- Đổi role user
- Đổi trạng thái active/inactive
- Xóa user
```

Đây là phần đáp ứng yêu cầu:

```text
Frontend quản trị: thêm/xóa người dùng, quyền.
```

---

## 4.6. SettingsPage

Trang:

```text
/settings
```

Chức năng cấu hình hệ thống:

```text
- Confidence threshold
- Auto capture interval
- Duplicate prevention
- Recognition cooldown
- Save unknown faces
- Save attendance snapshots
- Max faces per frame
```

Đây là phần đáp ứng yêu cầu:

```text
Frontend quản trị: cấu hình hệ thống.
```

---

## 4.7. SessionsPage

Trang:

```text
/sessions
```

Chức năng:

```text
- Tạo phiên điểm danh
- Gán phiên cho classId
- Đặt startTime / endTime
- Start session
- Close session
- Delete session
- Lọc session theo status
- Tìm kiếm session theo tên/lớp
```

Status của session:

```text
DRAFT
ACTIVE
CLOSED
EXPIRED
```

Session dùng để xác định sinh viên đang điểm danh cho:

```text
Lớp nào?
Buổi nào?
Phiên nào?
Trong khoảng thời gian nào?
```

---

## 4.8. HistoryPage

Trang:

```text
/history
```

Chức năng:

```text
- Xem lịch sử điểm danh
- Lọc theo classId
- Lọc theo ngày
- Hiển thị studentId, fullName, classId, status, confidence, time
```

---

## 4.9. DashboardPage

Trang:

```text
/dashboard
```

Chức năng:

```text
- Tổng số sinh viên
- Tổng số lượt điểm danh
- Số vắng/chưa điểm danh
- Tỷ lệ chuyên cần
- Danh sách điểm danh gần nhất
```

---

# 5. Các API frontend cần backend cung cấp

Tất cả API đều có prefix:

```text
/api
```

Ví dụ:

```text
http://localhost:8000/students
```

---

# 6. Auth API

## 6.1. Login

```http
POST /api/auth/login
```

Request:

```json
{
  "email": "admin@gmail.com",
  "password": "123456"
}
```

Response bắt buộc:

```json
{
  "success": true,
  "token": "jwt_token_here",
  "user": {
    "id": "1",
    "fullName": "Admin User",
    "email": "admin@gmail.com",
    "role": "admin"
  }
}
```

Role hợp lệ:

```text
admin
teacher
student
```

Frontend cần đúng các field:

```text
token
user.id
user.fullName
user.email
user.role
```

---

## 6.2. Get current user

```http
GET /api/auth/me
```

Header:

```http
Authorization: Bearer <token>
```

Response:

```json
{
  "id": "1",
  "fullName": "Admin User",
  "email": "admin@gmail.com",
  "role": "admin"
}
```

---

## 6.3. Logout

```http
POST /api/auth/logout
```

Response:

```json
{
  "success": true
}
```

Frontend vẫn sẽ tự xóa localStorage khi logout.

---

# 7. Attendance API

## 7.1. Recognize face and record attendance

```http
POST /api/attendance/recognize
```

Request frontend gửi:

```json
{
  "image": "data:image/jpeg;base64,...",
  "classId": "AI-01",
  "sessionId": "SESSION-001"
}
```

Ý nghĩa:

```text
image: ảnh base64 lấy từ webcam
classId: mã lớp của phiên điểm danh
sessionId: mã phiên điểm danh đang active
```

Response khi nhận diện thành công:

```json
{
  "success": true,
  "student": {
    "id": "22020301",
    "studentId": "22020301",
    "fullName": "Nguyen Van A",
    "classId": "AI-01"
  },
  "confidence": 0.93,
  "status": "PRESENT",
  "message": "Attendance recorded successfully"
}
```

Response khi không nhận diện được:

```json
{
  "success": false,
  "student": null,
  "confidence": 0,
  "status": "UNKNOWN",
  "message": "Face not recognized"
}
```

Response khi confidence thấp:

```json
{
  "success": false,
  "student": null,
  "confidence": 0.45,
  "status": "LOW_CONFIDENCE",
  "message": "Confidence is too low"
}
```

Frontend đang dùng các field:

```text
data.student
data.confidence
data.status
data.message
```

Lưu ý:

```text
confidence phải là số từ 0 đến 1.
Ví dụ 0.93 nghĩa là 93%.
Không trả 93 vì frontend sẽ hiểu thành 9300%.
```

---

# 8. Students API

## 8.1. Get students

```http
GET /api/students
```

Response dạng 1:

```json
{
  "students": [
    {
      "studentId": "22020301",
      "fullName": "Nguyen Van A",
      "classId": "AI-01",
      "email": "student1@gmail.com",
      "faceImageUrl": "http://localhost:5000/uploads/22020301.jpg"
    }
  ]
}
```

Response dạng 2 cũng được:

```json
[
  {
    "studentId": "22020301",
    "fullName": "Nguyen Van A",
    "classId": "AI-01",
    "email": "student1@gmail.com",
    "faceImageUrl": "http://localhost:5000/uploads/22020301.jpg"
  }
]
```

Frontend đã xử lý cả hai dạng:

```js
data.students || data || []
```

---

## 8.2. Create student

```http
POST /api/students
```

Request:

```json
{
  "studentId": "22020301",
  "fullName": "Nguyen Van A",
  "classId": "AI-01",
  "email": "student1@gmail.com",
  "faceImage": "data:image/png;base64,..."
}
```

Backend nên làm:

```text
1. Lưu thông tin sinh viên vào database
2. Lưu ảnh khuôn mặt vào object storage hoặc local storage
3. Gửi ảnh sang AI service để tạo face embedding
4. Lưu embedding vào vector database
5. Trả kết quả cho frontend
```

Response:

```json
{
  "success": true,
  "student": {
    "studentId": "22020301",
    "fullName": "Nguyen Van A",
    "classId": "AI-01",
    "email": "student1@gmail.com",
    "faceImageUrl": "http://localhost:5000/uploads/22020301.jpg"
  }
}
```

---

## 8.3. Delete student

```http
DELETE /api/students/:studentId
```

Response:

```json
{
  "success": true,
  "message": "Student deleted successfully"
}
```

Backend nên xóa hoặc vô hiệu hóa:

```text
- student record
- face image
- face embedding trong vector database
```

---

# 9. Users API

## 9.1. Get users

```http
GET /api/users
```

Response:

```json
{
  "users": [
    {
      "id": "1",
      "fullName": "Admin User",
      "email": "admin@gmail.com",
      "role": "admin",
      "status": "active",
      "createdAt": "2026-05-14 08:00:00"
    }
  ]
}
```

---

## 9.2. Create user

```http
POST /api/users
```

Request:

```json
{
  "fullName": "Teacher User",
  "email": "teacher@gmail.com",
  "password": "123456",
  "role": "teacher"
}
```

Response:

```json
{
  "success": true,
  "user": {
    "id": "2",
    "fullName": "Teacher User",
    "email": "teacher@gmail.com",
    "role": "teacher",
    "status": "active"
  }
}
```

---

## 9.3. Update user role

```http
PATCH /api/users/:id/role
```

Request:

```json
{
  "role": "teacher"
}
```

Response:

```json
{
  "success": true
}
```

---

## 9.4. Update user status

```http
PATCH /api/users/:id/status
```

Request:

```json
{
  "status": "inactive"
}
```

Response:

```json
{
  "success": true
}
```

Status hợp lệ:

```text
active
inactive
```

---

## 9.5. Delete user

```http
DELETE /api/users/:id
```

Response:

```json
{
  "success": true
}
```

---

# 10. Settings API

## 10.1. Get settings

```http
GET /api/settings
```

Response:

```json
{
  "confidenceThreshold": 0.75,
  "autoCaptureInterval": 3000,
  "duplicatePrevention": true,
  "recognitionCooldown": 30,
  "saveUnknownFaces": true,
  "saveAttendanceSnapshots": true,
  "maxFacesPerFrame": 1
}
```

---

## 10.2. Update settings

```http
PUT /api/settings
```

Request:

```json
{
  "confidenceThreshold": 0.8,
  "autoCaptureInterval": 2500,
  "duplicatePrevention": true,
  "recognitionCooldown": 30,
  "saveUnknownFaces": true,
  "saveAttendanceSnapshots": true,
  "maxFacesPerFrame": 3
}
```

Response:

```json
{
  "success": true,
  "settings": {
    "confidenceThreshold": 0.8,
    "autoCaptureInterval": 2500,
    "duplicatePrevention": true,
    "recognitionCooldown": 30,
    "saveUnknownFaces": true,
    "saveAttendanceSnapshots": true,
    "maxFacesPerFrame": 3
  }
}
```

---

# 11. Sessions API

Session là phiên điểm danh cho một lớp trong một buổi học.

## 11.1. Get sessions

```http
GET /api/sessions
```

Response:

```json
{
  "sessions": [
    {
      "id": "SESSION-001",
      "sessionName": "Week 1 Attendance",
      "classId": "AI-01",
      "startTime": "2026-05-14T08:00",
      "endTime": "2026-05-14T10:00",
      "status": "ACTIVE"
    }
  ]
}
```

---

## 11.2. Create session

```http
POST /api/sessions
```

Request:

```json
{
  "sessionName": "Week 1 Attendance",
  "classId": "AI-01",
  "startTime": "2026-05-14T08:00",
  "endTime": "2026-05-14T10:00"
}
```

Response:

```json
{
  "success": true,
  "session": {
    "id": "SESSION-001",
    "sessionName": "Week 1 Attendance",
    "classId": "AI-01",
    "startTime": "2026-05-14T08:00",
    "endTime": "2026-05-14T10:00",
    "status": "DRAFT"
  }
}
```

---

## 11.3. Start session

```http
PATCH /api/sessions/:id/start
```

Response:

```json
{
  "success": true,
  "status": "ACTIVE"
}
```

Backend nên đảm bảo:

```text
Có thể chỉ cho một session ACTIVE trên cùng một class tại một thời điểm.
```

---

## 11.4. Close session

```http
PATCH /api/sessions/:id/close
```

Response:

```json
{
  "success": true,
  "status": "CLOSED"
}
```

---

## 11.5. Delete session

```http
DELETE /api/sessions/:id
```

Response:

```json
{
  "success": true
}
```

---

## 11.6. Get active sessions

```http
GET /api/sessions/active
```

Response:

```json
{
  "sessions": [
    {
      "id": "SESSION-001",
      "sessionName": "Week 1 Attendance",
      "classId": "AI-01",
      "startTime": "2026-05-14T08:00",
      "endTime": "2026-05-14T10:00",
      "status": "ACTIVE"
    }
  ]
}
```

AttendancePage sẽ dùng API này để lấy session đang mở.

---

# 12. History API

## 12.1. Get attendance history

```http
GET /api/attendance/history
```

Frontend có thể gửi query params:

```http
GET /api/attendance/history?classId=AI-01&date=2026-05-14
```

Response dạng 1:

```json
{
  "history": [
    {
      "id": "1",
      "date": "2026-05-14",
      "time": "08:05:12",
      "classId": "AI-01",
      "sessionId": "SESSION-001",
      "studentId": "22020301",
      "fullName": "Nguyen Van A",
      "status": "PRESENT",
      "confidence": 0.93
    }
  ]
}
```

Response dạng 2 cũng được:

```json
[
  {
    "id": "1",
    "date": "2026-05-14",
    "time": "08:05:12",
    "classId": "AI-01",
    "sessionId": "SESSION-001",
    "studentId": "22020301",
    "fullName": "Nguyen Van A",
    "status": "PRESENT",
    "confidence": 0.93
  }
]
```

Frontend xử lý cả hai dạng:

```js
data.history || data || []
```

---

# 13. Dashboard API

## 13.1. Get dashboard stats

```http
GET /api/dashboard/stats
```

Response:

```json
{
  "totalStudents": 40,
  "totalAttendance": 32,
  "absentCount": 8,
  "attendanceRate": 80,
  "recentRecords": [
    {
      "id": "1",
      "time": "2026-05-14 08:05:12",
      "classId": "AI-01",
      "sessionId": "SESSION-001",
      "studentId": "22020301",
      "fullName": "Nguyen Van A",
      "status": "PRESENT",
      "confidence": 0.93
    }
  ]
}
```

---

# 14. Quy ước status

## 14.1. Attendance status

```text
PRESENT
UNKNOWN
LOW_CONFIDENCE
ABSENT
ERROR
```

Ý nghĩa:

```text
PRESENT: nhận diện thành công và đã điểm danh
UNKNOWN: không nhận diện được khuôn mặt
LOW_CONFIDENCE: có kết quả nhưng độ tin cậy thấp
ABSENT: vắng mặt
ERROR: có lỗi trong quá trình xử lý
```

## 14.2. Session status

```text
DRAFT
ACTIVE
CLOSED
EXPIRED
```

Ý nghĩa:

```text
DRAFT: phiên mới tạo, chưa mở
ACTIVE: phiên đang mở, được phép điểm danh
CLOSED: phiên đã đóng
EXPIRED: phiên quá thời gian
```

## 14.3. User status

```text
active
inactive
```

---

# 15. Quy ước confidence

AI/backend cần trả `confidence` dưới dạng số từ `0` đến `1`.

Đúng:

```json
{
  "confidence": 0.93
}
```

Sai:

```json
{
  "confidence": 93
}
```

Frontend sẽ tự hiển thị thành phần trăm:

```js
Math.round(confidence * 100)
```

---

# 16. Luồng hệ thống đề xuất

## 16.1. Luồng đăng ký sinh viên

```text
Admin tạo student trên StudentsPage
        |
        v
Frontend gửi student info + faceImage base64
        |
        v
Backend lưu student vào database
        |
        v
Backend lưu ảnh vào object storage
        |
        v
Backend gửi task tạo embedding vào queue
        |
        v
AI worker tạo face embedding
        |
        v
Lưu embedding vào vector database
```

---

## 16.2. Luồng điểm danh realtime

```text
Admin/Teacher tạo session
        |
        v
Admin/Teacher start session
        |
        v
Student/User vào AttendancePage
        |
        v
Frontend lấy active sessions
        |
        v
Frontend mở camera và chụp frame
        |
        v
Frontend gửi image + classId + sessionId
        |
        v
Backend kiểm tra session ACTIVE
        |
        v
Backend gửi ảnh sang AI service
        |
        v
AI nhận diện khuôn mặt
        |
        v
Backend lưu attendance record
        |
        v
Frontend hiển thị kết quả
```

---

# 17. Backend cần chú ý

## 17.1. Bật CORS

Frontend chạy ở:

```text
http://localhost:5173
```

Backend cần bật CORS cho origin này.

Nếu dùng Express:

```js
import cors from 'cors'

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}))
```

Giai đoạn dev có thể dùng:

```js
app.use(cors())
```

---

## 17.2. Chống điểm danh trùng

Một sinh viên chỉ nên được điểm danh một lần trong cùng một session.

Rule đề xuất:

```text
unique(studentId, sessionId)
```

Nếu sinh viên đã điểm danh rồi, backend có thể trả:

```json
{
  "success": true,
  "student": {
    "id": "22020301",
    "studentId": "22020301",
    "fullName": "Nguyen Van A",
    "classId": "AI-01"
  },
  "confidence": 0.95,
  "status": "PRESENT",
  "alreadyCheckedIn": true,
  "message": "Student already attended"
}
```

---

## 17.3. Kiểm tra session trước khi điểm danh

Backend nên kiểm tra:

```text
sessionId có tồn tại không?
session có status ACTIVE không?
classId có khớp session không?
thời gian hiện tại có nằm trong startTime/endTime không?
student có thuộc classId không?
```

---

# 18. AI service cần cung cấp gì?

AI service không cần giao tiếp trực tiếp với frontend.

Luồng nên là:

```text
Frontend -> Backend -> AI Service -> Backend -> Frontend
```

## 18.1. Recognize face

Backend gọi AI:

```http
POST /ai/recognize
```

Request backend gửi sang AI:

```json
{
  "image": "data:image/jpeg;base64,...",
  "classId": "AI-01"
}
```

Response AI trả về:

```json
{
  "recognized": true,
  "studentId": "22020301",
  "confidence": 0.93
}
```

Nếu không nhận diện được:

```json
{
  "recognized": false,
  "studentId": null,
  "confidence": 0
}
```

---

## 18.2. Register face

Backend gọi AI khi thêm sinh viên:

```http
POST /ai/register-face
```

Request:

```json
{
  "studentId": "22020301",
  "image": "data:image/png;base64,..."
}
```

Response:

```json
{
  "success": true,
  "studentId": "22020301",
  "embeddingSaved": true
}
```

---

# 19. Storage yêu cầu theo đề bài

Hệ thống cần tận dụng tối thiểu các loại lưu trữ sau.

## 19.1. Database

Gợi ý:

```text
PostgreSQL
```

Dùng để lưu:

```text
users
students
classes
sessions
attendance_records
system_settings
```

## 19.2. Object storage

Gợi ý:

```text
MinIO
```

Dùng để lưu:

```text
ảnh đăng ký khuôn mặt
snapshot lúc điểm danh
ảnh unknown face
file export báo cáo nếu có
```

## 19.3. Vector database

Gợi ý:

```text
Qdrant hoặc FAISS
```

Dùng để lưu:

```text
face embeddings
studentId payload
classId payload
```

## 19.4. Message queue

Gợi ý:

```text
Redis + Celery/RQ
```

Dùng cho tác vụ nền:

```text
tạo face embedding khi admin thêm sinh viên
rebuild face index
xử lý ảnh unknown
backup dữ liệu
```

---

# 20. Docker Compose service đề xuất

Toàn hệ thống nên có:

```text
frontend
backend
ai-service
postgres
minio
qdrant
redis
nginx
```

Ý nghĩa:

```text
frontend: React app
backend: API nghiệp vụ
ai-service: xử lý nhận diện khuôn mặt
postgres: database chính
minio: object storage
qdrant: vector database
redis: queue/cache
nginx: reverse proxy/load balancer
```

---

# 21. Dockerfile frontend gợi ý

Trong thư mục frontend tạo file:

```text
Dockerfile
```

Nội dung giai đoạn development:

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
```

---

# 22. Checklist ghép frontend với backend

Backend cần đảm bảo:

```text
[ ] Chạy đúng port 5000 hoặc sửa VITE_API_BASE_URL
[ ] Bật CORS cho frontend
[ ] Có POST /api/auth/login
[ ] Có POST /api/attendance/recognize
[ ] Có GET /api/students
[ ] Có POST /api/students
[ ] Có DELETE /api/students/:studentId
[ ] Có GET /api/users
[ ] Có POST /api/users
[ ] Có PATCH /api/users/:id/role
[ ] Có PATCH /api/users/:id/status
[ ] Có DELETE /api/users/:id
[ ] Có GET /api/settings
[ ] Có PUT /api/settings
[ ] Có GET /api/sessions
[ ] Có POST /api/sessions
[ ] Có PATCH /api/sessions/:id/start
[ ] Có PATCH /api/sessions/:id/close
[ ] Có DELETE /api/sessions/:id
[ ] Có GET /api/sessions/active
[ ] Có GET /api/attendance/history
[ ] Có GET /api/dashboard/stats
[ ] Response trả đúng format README
```

AI cần đảm bảo:

```text
[ ] Nhận ảnh base64
[ ] Detect được khuôn mặt
[ ] Tạo face embedding
[ ] So sánh embedding trong vector database
[ ] Trả studentId và confidence
[ ] Có xử lý UNKNOWN / LOW_CONFIDENCE
[ ] Có API hoặc worker để register face embedding
```

---

# 23. Lỗi thường gặp

## 23.1. Frontend báo Cannot connect to backend

Nguyên nhân:

```text
Backend chưa chạy
Sai VITE_API_BASE_URL
Backend chưa bật CORS
Endpoint chưa đúng
```

Kiểm tra:

```text
http://localhost:8000/students
```

---

## 23.2. Login thành công nhưng API khác bị 401

Kiểm tra backend có đọc header:

```http
Authorization: Bearer <token>
```

Frontend đã tự gửi token qua `axios.js`.

---

## 23.3. Confidence hiển thị sai

Nếu frontend hiện:

```text
9300%
```

thì backend/AI đang trả:

```json
{
  "confidence": 93
}
```

Cần trả:

```json
{
  "confidence": 0.93
}
```

---

## 23.4. AttendancePage không có session

Cần tạo session trong `/sessions` và bấm `Start`.

Sau đó `/attendance` mới lấy được active session từ:

```http
GET /api/sessions/active
```

---

# 24. Quy trình demo đề xuất

```text
1. Login bằng admin
2. Vào UsersPage tạo user teacher/student
3. Vào StudentsPage thêm sinh viên và upload ảnh khuôn mặt
4. Vào SettingsPage kiểm tra confidence threshold
5. Vào SessionsPage tạo session cho lớp AI-01
6. Bấm Start session
7. Vào AttendancePage mở camera
8. Bấm Capture hoặc Start Auto Attendance
9. Hệ thống nhận diện và hiển thị kết quả
10. Vào HistoryPage xem bản ghi điểm danh
11. Vào DashboardPage xem thống kê
```

---

# 25. Ghi chú cho partner backend/AI

Frontend hiện tại có một số API có thể đang mock để test giao diện. Khi backend hoàn thiện, chỉ cần thay các file API mock trong `src/api/` về dạng gọi `api.get`, `api.post`, `api.patch`, `api.delete`.

Các response nên giữ đúng format trong README này để frontend không cần sửa nhiều.

Quan trọng nhất là các field sau phải thống nhất:

```text
user.role
student.studentId
student.fullName
student.classId
session.id
session.classId
session.status
attendance.confidence
attendance.status
```

````

---

</details>
