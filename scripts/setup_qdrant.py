import os
import pickle
import uuid
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct

def init_and_upload_qdrant():
    # 1. Kết nối tới Qdrant đang chạy trên Docker
    client = QdrantClient("localhost", port=6333)
    collection_name = "face_embeddings"

    print("--- KHỞI TẠO QDRANT VECTOR DATABASE ---")
    
    # 2. Khởi tạo Collection với size = 512 (Chuẩn ArcFace)
    client.recreate_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(size=512, distance=Distance.COSINE),
    )
    print(f"Đã tạo thành công collection: '{collection_name}' (Size: 512)")

    # 3. Đọc dữ liệu từ file PKL
    pkl_path = os.path.join("data", "processed", "face_vectors.pkl")
    if not os.path.exists(pkl_path):
        print(f"Không tìm thấy file {pkl_path}!")
        return

    with open(pkl_path, "rb") as f:
        embeddings_dict = pickle.load(f)

    # 4. Đẩy dữ liệu lên Qdrant
    points = []
    print("\nĐang chuẩn bị dữ liệu đẩy lên Server...")
    for student_id, vectors in embeddings_dict.items():
        for idx, vector in enumerate(vectors):
            # Qdrant cần một ID duy nhất (chuỗi UUID) cho mỗi điểm ảnh
            point_id = str(uuid.uuid4())
            
            # Gắn kèm payload (thông tin đi kèm) là mã sinh viên
            payload = {"student_id": student_id, "image_index": idx + 1}
            
            points.append(PointStruct(id=point_id, vector=vector, payload=payload))
            
    if points:
        client.upsert(collection_name=collection_name, points=points)
        print(f"[THÀNH CÔNG] Đã đẩy {len(points)} vector khuôn mặt lên Qdrant!")

if __name__ == "__main__":
    init_and_upload_qdrant()