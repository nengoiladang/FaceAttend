import { useState } from "react"
import AdminLayout from "../layouts/AdminLayout"

export default function AdminLogs() {
  const logs = [
    { id: "EMP001", name: "Nguyen Van A", time: "08:00 AM", status: "Success" },
    { id: "EMP002", name: "Tran Thi B", time: "08:15 AM", status: "Success" },
    { id: "EMP003", name: "Le Van C", time: "08:30 AM", status: "Failed" },
    { id: "EMP001", name: "Nguyen Van A", time: "08:00 AM", status: "Success" }, // Thêm data giả
  ]

  const [search, setSearch] = useState("")
  const [results, setResults] = useState([])
  const [searched, setSearched] = useState(false)

  const handleSearch = () => {
    const filtered = logs.filter((log) =>
      log.id.toLowerCase().includes(search.toLowerCase())
    )
    setResults(filtered)
    setSearched(true)
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch()
    }
  }

  return (
    <AdminLayout>
          <h1 className="text-4xl font-bold mb-8">Attendance Logs</h1>

          {/* Ô TÌM KIẾM */}
          <div className="flex gap-4 mb-8">
            <input
              type="text"
              placeholder="Enter Employee ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              className="border p-3 rounded-xl w-[300px]"
            />
            <button
              onClick={handleSearch}
              className="bg-blue-600 text-white px-6 rounded-xl hover:bg-blue-700"
            >
              Search
            </button>
          </div>

          {/* KẾT QUẢ TÌM KIẾM */}
          {results.length > 0 && (
            <table className="w-full bg-white shadow-lg rounded-2xl overflow-hidden">
              <thead className="bg-gray-200">
                <tr>
                  <th className="p-4 text-left">Employee ID</th>
                  <th className="p-4 text-left">Name</th>
                  <th className="p-4 text-left">Time</th>
                  <th className="p-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.map((log, index) => (
                  <tr key={index} className="border-t">
                    <td className="p-4 font-bold">{log.id}</td>
                    <td className="p-4">{log.name}</td>
                    <td className="p-4">{log.time}</td>
                    <td className="p-4">
                      <span className={log.status === "Success" ? "text-green-600 font-bold" : "text-red-600 font-bold"}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* KHÔNG TÌM THẤY */}
          {searched && results.length === 0 && (
            <div className="bg-red-100 text-red-600 p-4 rounded-xl text-center font-bold">
              No logs found for "{search}"
            </div>
          )}
    </AdminLayout>
  )
}