import { useState } from "react"

import Navbar from "../components/Navbar"

export default function SearchLogs() {
  const logs = [
    {
      id: "EMP001",
      name: "Nguyen Van A",
      time: "08:00 AM",
      status: "Success",
    },

    {
      id: "EMP002",
      name: "Tran Thi B",
      time: "08:10 AM",
      status: "Success",
    },

    {
      id: "EMP003",
      name: "Le Van C",
      time: "08:30 AM",
      status: "Failed",
    },
  ]

  const [search, setSearch] =
    useState("")

  const [results, setResults] =
    useState([])
  const [searched, setSearched] =
  useState(false)
  
  const handleSearch = () => {
    const filtered = logs.filter(
      (log) =>
        log.id
          .toLowerCase()
          .includes(search.toLowerCase())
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
    <div>
      <Navbar />

      <div className="p-10">
        <h1 className="text-4xl font-bold mb-8">
          Search Attendance Logs
        </h1>

        <div className="flex gap-4 mb-8">
          <input
            type="text"
            placeholder="Enter Employee ID"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            onKeyDown={handleKeyDown}
            className="
              border
              p-3
              rounded-xl
              w-[300px]
            "
          />

          <button
            onClick={handleSearch}
            className="
              bg-blue-600
              text-white
              px-6
              rounded-xl
              hover:bg-blue-700
            "
          >
            Search
          </button>
        </div>

        {results.length > 0 && (
          <table
            className="
              w-full
              border-collapse
              bg-white
              shadow-lg
              rounded-2xl
              overflow-hidden
            "
          >
            <thead className="bg-gray-200">
              <tr>
                <th className="p-4">
                  Employee ID
                </th>

                <th className="p-4">
                  Time
                </th>

                <th className="p-4">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {results.map((log) => (
                <tr
                  key={log.id}
                  className="border-t"
                >
                  <td className="p-4">
                    {log.id}
                  </td>

                  <td className="p-4">
                    {log.time}
                  </td>

                  <td className="p-4">
                    {log.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {searched &&
        results.length === 0 && (
            <p className="text-red-500">
              No logs found
            </p>
          )}
      </div>
    </div>
  )
}