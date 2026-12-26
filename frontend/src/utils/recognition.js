const reasons = {
  INVALID_IMAGE: 'Ảnh không hợp lệ. Hãy dùng ảnh JPEG hoặc PNG.',
  IMAGE_TOO_LARGE: 'Ảnh quá lớn. Hãy chọn ảnh nhỏ hơn 8 MB và 16 megapixel.',
  NO_FACE: 'Chưa thấy khuôn mặt. Hãy nhìn thẳng vào camera.',
  OUT_OF_FRAME: 'Đưa toàn bộ khuôn mặt vào khung hình.',
  MULTIPLE_FACES: 'Chỉ một người được đứng trong khung hình mỗi lượt.',
  LOOK_FORWARD: 'Nhìn thẳng ở bước đầu và bước cuối.',
  TOO_DARK: 'Khuôn mặt quá tối. Hãy thêm ánh sáng từ phía trước.',
  TOO_BRIGHT: 'Ánh sáng quá mạnh. Hãy tránh nguồn sáng trực tiếp.',
  LOW_DETAIL: 'Ảnh thiếu chi tiết. Hãy điều chỉnh ánh sáng và thử lại.',
  BLURRY: 'Ảnh bị mờ. Hãy giữ yên ở mỗi bước.',
  TOO_FAR: 'Khuôn mặt quá nhỏ. Hãy đến gần camera hơn.',
  LIVENESS_FAILED: 'Chưa xác minh được người thật. Hãy bỏ ảnh hoặc màn hình và thử lại.',
  TURN_REQUIRED: 'Chưa thấy động tác đúng hướng. Hãy quay đầu nhẹ theo mũi tên rồi nhìn thẳng.',
  INCONSISTENT_FACE: 'Khuôn mặt không nhất quán giữa các bước. Hãy thử lại.',
  NO_ENROLLMENT: 'Chưa có mẫu khuôn mặt phù hợp. Kiểm tra đăng ký ở mục Sinh viên.',
  AMBIGUOUS: 'Có hai mẫu gần giống nhau. Hãy kiểm tra lại ảnh đăng ký.',
  LOW_CONFIDENCE: 'Chưa khớp ảnh đăng ký. Kiểm tra ánh sáng và nhìn thẳng khi bắt đầu.',
  INVALID_CHALLENGE: 'Lượt xác minh đã hết hạn. Hãy bắt đầu lại.',
  REPLAY: 'Chuỗi ảnh đã được sử dụng. Hãy thực hiện lượt mới.',
  NOT_IN_CLASS: 'Sinh viên không thuộc lớp này.',
  SESSION_CLOSED: 'Phiên đã đóng hoặc không khớp lớp. Hãy tải lại danh sách phiên.',
  SESSION_NOT_FOUND: 'Không tìm thấy phiên hoặc lớp. Hãy tải lại danh sách phiên.',
  QUEUE_ERROR: 'Không gửi được ảnh đến bộ xử lý. Hãy thử lại.',
  PROCESSING_ERROR: 'Xử lý ảnh thất bại. Hãy kiểm tra nhật ký worker.',
  TIMEOUT: 'Chưa nhận được kết quả. Hãy kiểm tra lịch sử trước khi thử lại.',
  CAMERA: 'Camera chưa sẵn sàng. Hãy kiểm tra quyền truy cập.',
}

export function explain(code) {
  return reasons[code] || 'Không nhận được kết quả từ máy chủ. Hãy thử lại.'
}

export function asUTC(value) {
  return new Date(/(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + 'Z')
}
