import { Link } from "react-router-dom"

export default function Navbar() {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "#111827",
        padding: "15px 30px",
      }}
    >
      <h2 style={{ color: "white" }}>
        Face Recognition
      </h2>

      <div
        style={{
          display: "flex",
          gap: "20px",
        }}
      >
        <Link
          to="/"
          style={{
            color: "white",
            textDecoration: "none",
          }}
        >
          Home
        </Link>

        <Link
          to="/checkin"
          style={{
            color: "white",
            textDecoration: "none",
          }}
        >
          Check In
        </Link>

        <Link
          to="/search"
          style={{
            color: "white",
            textDecoration: "none",
          }}
        >
          Search Logs
        </Link>

        <Link
          to="/login"
          style={{
            color: "white",
            textDecoration: "none",
          }}
        >
          Admin
        </Link>
      </div>
    </div>
  )
}