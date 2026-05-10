import Navbar from "../components/Navbar"
import AdminSidebar from "../components/AdminSidebar"

export default function AdminLayout({
  children,
}) {
  return (
    <div className="h-screen flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <AdminSidebar />

        <main
          className="
            flex-1
            overflow-y-auto
            p-10
            bg-gray-100
          "
        >
          {children}
        </main>
      </div>
    </div>
  )
}