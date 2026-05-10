import Navbar from "../components/Navbar"
import { useNavigate } from "react-router-dom" // 1. Import useNavigate

export default function Home() {
  const navigate = useNavigate() // 2. Khai báo navigate

  return (
    <div>
      <Navbar />

      <div className="p-10">
        <div className="bg-gray-100 p-10 rounded-2xl shadow-lg">
          <h1 className="text-4xl font-bold mb-4">
            Face Recognition System
          </h1>

          <p className="text-gray-600 text-lg">
            AI-powered employee attendance system
          </p>

          <button
            onClick={() => navigate('/checkin')} /* 3. Gắn sự kiện chuyển trang vào đây */
            className="
              mt-6
              bg-black
              text-white
              px-6
              py-3
              rounded-xl
              hover:bg-pink-600
            "
          >
            Start Check In
          </button>
        </div>
      </div>
    </div>
  )
}