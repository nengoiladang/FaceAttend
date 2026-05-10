import { Link, useLocation, useNavigate } from "react-router-dom"

export default function AdminSidebar() {
  const location = useLocation()
  const path = location.pathname
  
  // Dùng useNavigate để chuyển trang bằng code (khi bấm nút)
  const navigate = useNavigate()

  const handleLogout = () => {
    // Trong thực tế, ở đây sẽ có code xóa Token, xóa LocalStorage...
    // Hiện tại làm UI nên chúng ta chỉ cần chuyển hướng về trang Login (thường là trang "/")
    if (window.confirm("Are you sure you want to logout?")) {
      navigate("/") 
    }
  }

  return (
    // Thêm flex và flex-col để chia bố cục dọc
    <div className="w-[250px] h-full bg-gray-900 text-white p-6 flex flex-col overflow-hidden">
      
      {/* PHẦN MENU PHÍA TRÊN */}
      <div>
        <h2 className="text-2xl font-bold mb-8 text-white">Admin Panel</h2>

        <ul className="space-y-4">
          <li>
            <Link
              to="/admin"
              className={path === "/admin" ? "text-blue-400 font-bold" : "hover:text-blue-400"}
            >
              Dashboard
            </Link>
          </li>
          <li>
            <Link
              to="/admin/employees"
              className={path === "/admin/employees" ? "text-blue-400 font-bold" : "hover:text-blue-400"}
            >
              Employees
            </Link>
          </li>
          <li>
            <Link
              to="/admin/logs"
              className={path === "/admin/logs" ? "text-blue-400 font-bold" : "hover:text-blue-400"}
            >
              Attendance Logs
            </Link>
          </li>
          <li>
            <Link
              to="/admin/cameras"
              className={path === "/admin/cameras" ? "text-blue-400 font-bold" : "hover:text-blue-400"}
            >
              Cameras
            </Link>
          </li>
        </ul>
      </div>

      {/* PHẦN LOGOUT Ở DƯỚI ĐÁY */}
      {/* mt-auto: Tự động đẩy khối này xuống dưới cùng của màn hình */}
      <div className="mt-auto pt-6 border-t border-gray-700">
        <button 
          onClick={handleLogout}
          className="w-full text-left text-red-500 font-bold hover:text-red-400 transition-colors"
        >
          ← Logout
        </button>
      </div>

    </div>
  )
}