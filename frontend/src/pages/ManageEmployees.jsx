import { useState } from "react"
import AdminLayout from "../layouts/AdminLayout"

export default function ManageEmployees() {
  const [employees, setEmployees] = useState([
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
    { id: "EMP001", name: "Nguyen Van A", role: "Developer" },
    { id: "EMP002", name: "Tran Thi B", role: "HR" },
  ])

  const [showForm, setShowForm] = useState(false)
  const [newName, setNewName] = useState("")
  const [newRole, setNewRole] = useState("")

  const handleAddEmployee = () => {
    if (newName === "" || newRole === "") return

    const newEmployee = {
      id: "EMP" + Math.floor(Math.random() * 1000),
      name: newName,
      role: newRole,
    }

    setEmployees([...employees, newEmployee])
    setNewName("")
    setNewRole("")
    setShowForm(false)
  }

  return (
    <AdminLayout>
        {/* NỘI DUNG CHÍNH */} 
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-bold">Manage Employees</h1>
            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-green-600 text-white px-6 py-2 rounded-xl hover:bg-green-700"
            >
              {showForm ? "Cancel" : "+ Add Employee"}
            </button>
          </div>

          {showForm && (
            <div className="bg-gray-100 p-6 rounded-2xl mb-8 flex gap-4 items-end">
              <div>
                <label className="block mb-2 font-bold">Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="border p-2 rounded w-[250px]"
                  placeholder="Ex: Le Van C"
                />
              </div>
              <div>
                <label className="block mb-2 font-bold">Role</label>
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="border p-2 rounded w-[250px]"
                  placeholder="Ex: Designer"
                />
              </div>
              <button
                onClick={handleAddEmployee}
                className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          )}

          <table className="w-full bg-white shadow-lg rounded-2xl overflow-hidden">
            <thead className="bg-gray-200">
              <tr>
                <th className="p-4 text-left">ID</th>
                <th className="p-4 text-left">Name</th>
                <th className="p-4 text-left">Role</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id} className="border-t">
                  <td className="p-4 font-bold">{emp.id}</td>
                  <td className="p-4">{emp.name}</td>
                  <td className="p-4">{emp.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
    </AdminLayout>
  )
}