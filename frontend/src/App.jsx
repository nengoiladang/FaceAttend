import {
  BrowserRouter,
  Routes,
  Route
} from "react-router-dom"

import Home from "./pages/Home.jsx"
import CheckIn from "./pages/CheckIn.jsx"
import SearchLogs from "./pages/SearchLogs.jsx"
import Login from "./pages/Login.jsx"

import AdminDashboard from "./pages/AdminDashboard.jsx"
import ManageEmployees from "./pages/ManageEmployees"
import AdminLogs from "./pages/AdminLogs"
import AdminCameras from "./pages/AdminCameras"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />

        <Route
          path="/checkin"
          element={<CheckIn />}
        />

        <Route
          path="/search"
          element={<SearchLogs />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/admin"
          element={<AdminDashboard />}
        />

        <Route 
          path="/admin/employees" 
          element={<ManageEmployees />} 
        />
        <Route 
          path="/admin/logs" 
          element={<AdminLogs />} 
        />
        <Route 
          path="/admin/cameras" 
          element={<AdminCameras />} 
        />
        
      </Routes>
    </BrowserRouter>
  )
}

export default App