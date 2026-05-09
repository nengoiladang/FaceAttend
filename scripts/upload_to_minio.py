import os
from minio import Minio
from minio.error import S3Error

def upload_images_to_minio():
    client = Minio(
        "localhost:9000",
        access_key="admin123",
        secret_key="admin123",
        secure=False  
    )

    bucket_name = "face-register"

    if not client.bucket_exists(bucket_name):
        print(f"Bucket '{bucket_name}' chưa tồn tại. Hãy tạo trên Web Console trước!")
        return

    data_dir = os.path.join("data", "raw")
    if not os.path.exists(data_dir):
        print("Không tìm thấy thư mục 'data/raw/'.")
        return

    print(f"--- BẮT ĐẦU ĐẨY DỮ LIỆU LÊN BUCKET '{bucket_name}' ---")
    
    for student_id in os.listdir(data_dir):
        student_path = os.path.join(data_dir, student_id)
        if not os.path.isdir(student_path):
            continue

        print(f"\nĐang tải ảnh của SV: {student_id}")
        
        for file_name in os.listdir(student_path):
            file_path = os.path.join(student_path, file_name)
            object_name = f"{student_id}/{file_name}"
            
            try:
                client.fput_object(bucket_name, object_name, file_path)
                print(f"  + Đã upload: {object_name}")
            except S3Error as err:
                print(f"  - Lỗi: {err}")

    print("\n[THÀNH CÔNG] Toàn bộ dữ liệu thô đã được lưu trữ an toàn trên MinIO!")

if __name__ == "__main__":
    upload_images_to_minio()