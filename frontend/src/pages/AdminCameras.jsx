import { useState } from "react"
import AdminLayout from "../layouts/AdminLayout"

export default function AdminCameras() {
  // Dữ liệu giả lập các Camera trong hệ thống
  const [cameras, setCameras] = useState([
    { id: "CAM01", name: "Main Entrance", location: "Gate 1", status: "Online" },
    { id: "CAM02", name: "Back Door", location: "Gate 2", status: "Online" },
    { id: "CAM03", name: "Server Room", location: "Floor 2", status: "Offline" },
    { id: "CAM04", name: "Cafeteria", location: "Floor 1", status: "Online" },
  ])

  return (
    <AdminLayout>

        {/* NỘI DUNG CHÍNH */}
        <div className="flex-1 p-10 bg-gray-50 min-h-screen">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-bold">Camera Management</h1>
            <button className="bg-blue-600 text-white px-6 py-2 rounded-xl hover:bg-blue-700 font-bold shadow-md">
              + Add Camera
            </button>
          </div>

          {/* HIỂN THỊ CAMERA DẠNG LƯỚI (GRID) */}
          <div className="grid grid-cols-2 gap-6">
            {cameras.map((cam) => (
              <div key={cam.id} className="bg-white rounded-2xl shadow-lg overflow-hidden border">
                
                {/* Khu vực giả lập màn hình Video */}
                <div className="h-[250px] bg-gray-900 flex flex-col items-center justify-center relative">
                  {cam.status === "Online" ? (
                    <p className="text-green-400 font-mono animate-pulse">
                      [ Live Feed - {cam.name} ]
                    </p>
                  ) : (
                    <p className="text-red-500 font-mono">
                      [ Connection Lost ]
                    </p>
                  )}
                  
                  {/* Nhãn REC nhấp nháy góc màn hình */}
                  {cam.status === "Online" && (
                    <div className="absolute top-4 right-4 flex items-center gap-2">
                      <div className="w-3 h-3 bg-red-600 rounded-full animate-ping"></div>
                      <span className="text-red-500 font-bold text-sm">REC</span>
                    </div>
                  )}
                </div>

                {/* Thông tin bên dưới màn hình */}
                <div className="p-4">
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="text-xl font-bold">{cam.name}</h3>
                      <p className="text-gray-500 text-sm">Location: {cam.location}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${cam.status === "Online" ? 'bg-green-500' : 'bg-red-500'}`}></div>
                      <span className="font-bold text-gray-700">{cam.status}</span>
                    </div>
                  </div>
                </div>

              </div>
            ))}
          </div>
          
        </div>

    </AdminLayout>
  )
}