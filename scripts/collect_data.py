import cv2
import os

def import_and_standardize_images():
    # 1. Nhập thông tin
    student_id = input("Nhập Mã số sinh viên (ví dụ: 2402xxxx): ").strip()
    if not student_id:
        print("Lỗi: Mã sinh viên không được để trống!")
        return

    # Đường dẫn thư mục chứa ảnh gốc từ điện thoại
    source_dir = "uploads"
    
    # 2. Tạo thư mục đích: data/raw/<Mã_SV>
    save_path = os.path.join("data", "raw", student_id)
    os.makedirs(save_path, exist_ok=True)

    # 3. Quét các file trong thư mục uploads
    if not os.path.exists(source_dir):
        print(f"Không tìm thấy thư mục '{source_dir}'. Hãy tạo thư mục và cho ảnh vào trước.")
        return

    valid_extensions = ('.jpg', '.jpeg', '.png')
    image_files = [f for f in os.listdir(source_dir) if f.lower().endswith(valid_extensions)]

    if len(image_files) == 0:
        print(f"Không có file ảnh nào hợp lệ (.jpg, .png) trong thư mục '{source_dir}'!")
        return

    print(f"\n--- Đang xử lý {len(image_files)} ảnh cho SV: {student_id} ---")

    # 4. Đọc, chuẩn hóa format (nếu cần) và chuyển sang thư mục chuẩn
    count = 0
    for file_name in image_files:
        img_path = os.path.join(source_dir, file_name)
        
        # Dùng OpenCV đọc để đảm bảo file ảnh không bị lỗi
        img = cv2.imread(img_path)
        
        if img is not None:
            # Lưu lại với format tên chuẩn: MãSV_STT.jpg
            new_filename = os.path.join(save_path, f"{student_id}_{count+1}.jpg")
            
            cv2.imwrite(new_filename, img)
            print(f"Đã chuyển & đổi tên: {file_name} -> {student_id}_{count+1}.jpg")
            count += 1
            
        else:
            print(f"Lỗi đọc file: {file_name}")

    print(f"\nHoàn tất! Đã lưu chuẩn {count} ảnh vào thư mục: {save_path}")
    print("Vui lòng xóa thủ công ảnh trong thư mục 'uploads' để chuẩn bị cho sinh viên tiếp theo.")

if __name__ == "__main__":
    import_and_standardize_images()