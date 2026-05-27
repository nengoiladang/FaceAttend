## Triển khai trên Kubernetes (Helm Chart)

Hệ thống cung cấp cấu hình triển khai hoàn chỉnh bằng **Helm Chart (v3)** trên môi trường **Kubernetes (K8s)**. Các dịch vụ được đóng gói dưới dạng microservices giúp tự động kết nối, quản lý tập trung và bảo mật.

**Thông số dịch vụ Kubernetes:**

| Service | Type | Port nội bộ | Target Port | NodePort / Cách truy cập |
|---|---|---|---|---|
| `backend` | ClusterIP | `8000` | `8000` | Chỉ truy cập nội bộ |
| `frontend-user` | NodePort | `5173` | `5173` | NodePort: `30173` |
| `frontend-admin` | NodePort | `5174` | `5174` | NodePort: `30174` |
| `postgres` | ClusterIP | `5432` | `5432` | Chỉ truy cập nội bộ |
| `redis` | ClusterIP | `6379` | `6379` | Chỉ truy cập nội bộ |
| `minio` | ClusterIP | `9000` / `9001` | `9000` / `9001` | Chỉ truy cập nội bộ |
| `qdrant` | ClusterIP | `6333` | `6333` | Chỉ truy cập nội bộ |

> Ghi chú: Mật khẩu PostgreSQL (`postgres-password`) và MinIO (`minio-root-password`) được bảo mật bằng cách mã hóa tự động dạng Base64 bên trong đối tượng Secret `face-secrets` tại tệp `templates/secrets.yaml`.

---

## Yêu cầu

Để chạy được phần cấu hình Kubernetes này, máy tính của bạn cần có các công cụ sau:
- Kubernetes Cluster (Docker Desktop bật Kubernetes, Minikube hoặc K3s)
- Kubectl CLI (Công cụ điều khiển K8s)
- Helm CLI v3 (Trình quản lý gói)

> **Hướng dẫn nếu chưa đủ các yêu cầu trên:**
> - **Kích hoạt Kubernetes cục bộ (Docker Desktop):** Mở Docker Desktop -> Chọn Settings (Bánh răng) -> Chọn mục *Kubernetes* -> Tích chọn *Enable Kubernetes* -> Bấm *Apply & Restart* (Đợi 2-3 phút để Docker Desktop tự thiết lập cụm K8s).
> - **Cài đặt Helm (Windows):** Mở PowerShell với quyền Admin và chạy lệnh: `choco install kubernetes-helm` (hoặc tải trực tiếp file `.exe` từ trang chủ [helm.sh](https://helm.sh/)).
> - **Cài đặt Kubectl (Windows):** Mở PowerShell với quyền Admin và chạy lệnh: `choco install kubernetes-cli` (hoặc tải trực tiếp từ trang chủ kubernetes.io).

---

## Cài đặt & Chạy trên K8s

### 1. Kiểm tra kết nối cụm K8s

```bash
kubectl get nodes
```
### 2. Triển khai bằng Helm
Tại thư mục gốc 
```bash
helm install face-recognite-system ./helm-chart
```
### 3. Kiểm tra trạng thái hoạt động
```bash
kubectl get pods -w
```
Đợi cho đến khi toàn bộ 8/8 pod chuyển sang trạng thái Running.
## Mở cổng kết nối (Port Forwarding)
#### Do các dịch vụ chạy trong mạng ảo nội bộ của K8s, để truy cập và kiểm tra hệ thống từ trình duyệt ở host máy cá nhân, chạy các lệnh thông cổng sau trên các tab Terminal riêng biệt:

* Tab 1: Mở cổng Frontend Sinh viên: kubectl port-forward service/frontend-user 5173:5173

* Tab 2: Mở cổng Frontend Giảng viên / Admin: kubectl port-forward service/frontend-admin 5174:5174

* Tab 3: Mở cổng Backend API (Bắt buộc để Frontend gọi API thành công): kubectl port-forward service/backend 8000:8000
## Kiểm tra hệ thống trên K8s

|Giao diện| URL qua Port-Forward| URL qua NodePort (K8s IP)|
|---|---|---|
|Frontend Sinh viên| http://localhost:5173|http://localhost:30173|
|Frontend Giảng viên / Admin|	http://localhost:5174|	http://localhost:30174|
|API Docs (Swagger)	| http://localhost:8000/docs	| —|
## Kiểm tra Logs hoạt động thực tế
```bash
# Xem logs của Backend API
kubectl logs -f deployment/backend

# Xem logs xử lý tác vụ AI ngầm của Celery Worker
kubectl logs -f deployment/celery-worker
```
## Gỡ cài đặt / Tắt hệ thống trên K8s
```bash
helm uninstall face-recognite-system
```