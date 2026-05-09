import os
import pickle
from deepface import DeepFace

def extract_embeddings_from_local():
    # 1. Đường dẫn thư mục chứa ảnh đã sắp xếp
    data_dir = os.path.join("data", "raw")
    
    # Tạo thư mục chứa dữ liệu Vector đã xử lý
    processed_dir = os.path.join("data", "processed")
    os.makedirs(processed_dir, exist_ok=True)
    
    # Dictionary dùng để chứa cặp: Mã SV - Danh sách Vector
    embeddings_dict = {}

    print("--- BẮT ĐẦU TRÍCH XUẤT ĐẶC TRƯNG BẰNG MODEL ARCFACE ---")
    
    # 2. Duyệt qua từng thư mục sinh viên (VD: data/raw/21020001)
    for student_id in os.listdir(data_dir):
        student_path = os.path.join(data_dir, student_id)
        if not os.path.isdir(student_path):
            continue
            
        print(f"\n[Processing] Đang phân tích khuôn mặt cho SV: {student_id}")
        embeddings_dict[student_id] = []
        
        # 3. Đọc từng ảnh của sinh viên đó
        for img_name in os.listdir(student_path):
            img_path = os.path.join(student_path, img_name)
            
            try:
                result = DeepFace.represent(
                    img_path=img_path, 
                    model_name="ArcFace", 
                    enforce_detection=True
                )
                
                # DeepFace trả về 1 danh sách, ta lấy embedding của khuôn mặt đầu tiên
                embedding = result[0]["embedding"]
                
                # Thêm vector 512 chiều này vào danh sách của SV
                embeddings_dict[student_id].append(embedding)
                print(f"  + Trích xuất thành công: {img_name} (Size: {len(embedding)})")
                
            except ValueError:
                print(f"  - CẢNH BÁO: Bỏ qua {img_name} do không phát hiện rõ khuôn mặt.")
            except Exception as e:
                print(f"  - LỖI KHI XỬ LÝ {img_name}: {e}")
                
    # 4. Lưu toàn bộ Vector vào file dạng nhị phân (.pkl)
    save_path = os.path.join(processed_dir, "face_vectors.pkl")
    with open(save_path, "wb") as f:
        pickle.dump(embeddings_dict, f)
        
    print(f"\n[HOÀN TẤT] Đã lưu toàn bộ Vector đặc trưng vào file: {save_path}")
    print("Sẵn sàng cho bước đẩy dữ liệu vào Qdrant (Vector Database)!")

if __name__ == "__main__":
    extract_embeddings_from_local()