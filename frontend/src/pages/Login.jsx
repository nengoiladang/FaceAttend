import { useState } from "react"
import { useNavigate } from "react-router-dom"
import Navbar from "../components/Navbar"

export default function Login() {
  const navigate = useNavigate()

  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")

  // Thêm 'e' (event) vào đây
  const handleLogin = (e) => {
    e.preventDefault() // QUAN TRỌNG: Ngăn chặn trình duyệt load lại trang khi nhấn Enter

    if (username === "admin" && password === "123456") {
      alert("Login successful!")
      navigate("/admin")
    } else {
      alert("Sai tài khoản hoặc mật khẩu! (Gợi ý: admin / 123456)")
    }
  }

  return (
    <div>
      <Navbar />

      <div className="flex justify-center mt-20">
        <div className="bg-white shadow-xl rounded-2xl p-10 w-[400px]">
          <h1 className="text-3xl font-bold mb-8">Admin Login</h1>

          {/* DÙNG THẺ <form> ĐỂ BỌC INPUT VÀ BUTTON LẠI */}
          <form onSubmit={handleLogin}>
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border p-3 rounded-xl mb-4"
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border p-3 rounded-xl mb-6"
            />

            <button
              type="submit" // Nút này giờ là nút Submit của Form
              className="w-full bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700"
            >
              Login
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}