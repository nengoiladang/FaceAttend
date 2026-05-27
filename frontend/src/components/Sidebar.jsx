import { NavLink, useNavigate } from 'react-router-dom'
import {
  clearAuthData,
  getRole,
  getUser,
} from '../utils/authStorage'

function Sidebar() {
  const navigate = useNavigate()
  const role = getRole()
  const user = getUser()

  const menuItems = [
    {
      label: 'Dashboard',
      path: '/dashboard',
      roles: ['student'],
    },
    {
      label: 'Attendance',
      path: '/attendance',
      roles: ['admin', 'teacher'],
    },
    {
      label: 'Classes',
      path: '/classes',
      roles: ['admin', 'teacher'],
    },
    {
      label: 'Sessions',
      path: '/sessions',
      roles: ['admin', 'teacher'],
    },
    {
      label: 'Students',
      path: '/students',
      roles: ['admin'],
    },
    {
      label: 'Users',
      path: '/users',
      roles: ['admin'],
    },
    {
      label: 'History',
      path: '/history',
      roles: ['admin', 'teacher'],
    },
    {
      label: 'Settings',
      path: '/settings',
      roles: ['admin'],
    },
  ]

  const visibleMenuItems = menuItems.filter((item) =>
    item.roles.includes(role)
  )

  const handleLogout = () => {
    clearAuthData()
    navigate('/login')
  }

  return (
    <aside className='h-screen w-64 bg-white shadow-md p-5 flex flex-col'>
      <div className='mb-8'>
        <h1 className='text-2xl font-bold text-blue-600'>
          FaceAttend
        </h1>

        <p className='text-sm text-gray-500'>
          AI Attendance System
        </p>
      </div>

      <nav className='space-y-2'>
        {visibleMenuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              isActive
                ? 'block px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold'
                : 'block px-4 py-2 rounded-lg text-gray-700 hover:bg-gray-100'
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className='mt-auto border-t pt-4'>
        {user && (
          <div className='mb-3'>
            <p className='font-semibold text-gray-800'>
              {user.fullName}
            </p>

            <p className='text-sm text-gray-500'>
              Role: {user.role}
            </p>
          </div>
        )}

        <button
          onClick={handleLogout}
          className='w-full bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600'
        >
          Logout
        </button>
      </div>
    </aside>
  )
}

export default Sidebar