import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import DashboardPage from '../pages/DashboardPage'
import AttendancePage from '../pages/AttendancePage'
import StudentsPage from '../pages/StudentsPage'
import ClassesPage from '../pages/ClassesPage'
import HistoryPage from '../pages/HistoryPage'
import LoginPage from '../pages/LoginPage'

import MainLayout from '../layouts/MainLayout'
import ProtectedRoute from './ProtectedRoute'
import AdminRoute from './AdminRoute'
import DefaultRedirect from './DefaultRedirect'
import UsersPage from '../pages/UsersPage'
import SettingsPage from '../pages/SettingsPage'
import SessionsPage from '../pages/SessionsPage'
import RoleRoute from './RoleRoute'

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path='/login'
          element={<LoginPage />}
        />

        <Route
          path='/'
          element={<DefaultRedirect />}
        />

        <Route
          path='/dashboard'
          element={
            <RoleRoute allowedRoles={['student']} redirectTo='/students'>
              <MainLayout>
                <DashboardPage />
              </MainLayout>
            </RoleRoute>
          }
        />

        <Route
          path='/attendance'
          element={
            <RoleRoute allowedRoles={['admin', 'teacher']} redirectTo='/dashboard'>
              <MainLayout>
                <AttendancePage />
              </MainLayout>
            </RoleRoute>
          }
        />

        <Route
          path='/students'
          element={
            <AdminRoute>
              <MainLayout>
                <StudentsPage />
              </MainLayout>
            </AdminRoute>
          }
        />
        <Route
          path='/classes'
          element={
            <RoleRoute allowedRoles={['admin', 'teacher']}>
              <MainLayout>
                <ClassesPage />
              </MainLayout>
            </RoleRoute>
          }
        />
        <Route
          path='/users'
          element={
            <AdminRoute>
              <MainLayout>
                <UsersPage />
              </MainLayout>
            </AdminRoute>
          }
        />
        <Route
          path='/settings'
          element={
            <AdminRoute>
              <MainLayout>
                <SettingsPage />
              </MainLayout>
            </AdminRoute>
          }
        />
        <Route
          path='/sessions'
          element={
            <RoleRoute allowedRoles={['admin', 'teacher']}>
              <MainLayout>
                <SessionsPage />
              </MainLayout>
            </RoleRoute>
          }
        />
        <Route
          path='/history'
          element={
            <RoleRoute allowedRoles={['admin', 'teacher']}>
              <MainLayout>
                <HistoryPage />
              </MainLayout>
            </RoleRoute>
          }
        />

        <Route
          path='*'
          element={<DefaultRedirect />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default AppRoutes