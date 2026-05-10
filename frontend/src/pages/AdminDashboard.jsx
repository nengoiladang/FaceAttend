import AdminLayout from "../layouts/AdminLayout"

export default function AdminDashboard() {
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
      time: "08:15 AM",
      status: "Success",
    },

    {
      id: "EMP003",
      name: "Le Van C",
      time: "08:30 AM",
      status: "Failed",
    },

    {
      id: "EMP004",
      name: "Pham Van D",
      time: "08:45 AM",
      status: "Success",
    },

    {
      id: "EMP005",
      name: "Hoang Thi E",
      time: "09:00 AM",
      status: "Success",
    },
    
    {
      id: "EMP005",
      name: "Hoang Thi E",
      time: "09:00 AM",
      status: "Success",
    },
    
  ]

  return (
    <AdminLayout>
      <h1 className="text-4xl font-bold mb-8">
        Dashboard
      </h1>

      <div
        className="
          grid
          grid-cols-3
          gap-6
          mb-10
        "
      >
        <div
          className="
            bg-blue-500
            text-white
            p-6
            rounded-2xl
            shadow-lg
          "
        >
          <h2 className="text-2xl">
            Employees
          </h2>

          <p className="text-4xl font-bold mt-4">
            120
          </p>
        </div>

        <div
          className="
            bg-green-500
            text-white
            p-6
            rounded-2xl
            shadow-lg
          "
        >
          <h2 className="text-2xl">
            Check Ins Today
          </h2>

          <p className="text-4xl font-bold mt-4">
            95
          </p>
        </div>

        <div
          className="
            bg-purple-500
            text-white
            p-6
            rounded-2xl
            shadow-lg
          "
        >
          <h2 className="text-2xl">
            Cameras Online
          </h2>

          <p className="text-4xl font-bold mt-4">
            8
          </p>
        </div>
      </div>

      <div
        className="
          bg-white
          shadow-lg
          rounded-2xl
          overflow-hidden
        "
      >
        <div className="p-6 border-b">
          <h2 className="text-2xl font-bold">
            Recent Logs
          </h2>
        </div>

        <table className="w-full">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-4 text-left">
                Employee ID
              </th>

              <th className="p-4 text-left">
                Name
              </th>

              <th className="p-4 text-left">
                Time
              </th>

              <th className="p-4 text-left">
                Status
              </th>
            </tr>
          </thead>

          <tbody>
            {logs.map((log, index) => (
              <tr
                key={index}
                className="border-t"
              >
                <td className="p-4">
                  {log.id}
                </td>

                <td className="p-4">
                  {log.name}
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
      </div>
    </AdminLayout>
  )
}