import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ScanFace, CalendarDays, Users, BookOpen, History, Settings2, UserRoundCog, LogOut, Menu, X, LayoutDashboard } from 'lucide-react'
import { clearAuthData, getRole, getUser } from '../utils/authStorage'
import { logout } from '../api/authApi'
import FaceMark from './FaceMark'

const staff = [
  ['/attendance', 'Điểm danh', ScanFace], ['/sessions', 'Phiên điểm danh', CalendarDays],
  ['/classes', 'Lớp học', BookOpen], ['/history', 'Lịch sử', History],
]
const admin = [['/students', 'Sinh viên', Users], ['/users', 'Tài khoản', UserRoundCog], ['/settings', 'Cài đặt', Settings2]]
const titles = { admin: 'Quản trị viên', teacher: 'Giảng viên', student: 'Sinh viên' }

function Links({ items, close }) {
  return items.map(([url, title, Icon]) => (
    <NavLink key={url} to={url} onClick={close}><Icon size={19} />{title}</NavLink>
  ))
}

export default function Sidebar() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const role = getRole()
  const user = getUser()
  const close = () => setOpen(false)
  async function signOut() {
    try { await logout() } finally {
      clearAuthData()
      navigate('/login', { replace: true })
    }
  }

  return <aside className="sidebar">
    <div className="brand-wrap"><FaceMark />
      <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Trình đơn" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
    </div>
    <div className={'nav-body' + (open ? ' expanded' : '')}>
      <nav>
        <small>Không gian làm việc</small>
        <Links items={role === 'student' ? [['/dashboard', 'Tổng quan', LayoutDashboard]] : staff} close={close}/>
        {role === 'admin' && <><small>Quản trị</small><Links items={admin} close={close}/></>}
      </nav>
      <div className="account">
        <span className="initial">{user?.fullName?.[0] || 'A'}</span>
        <div><strong>{user?.fullName}</strong><p>{titles[role]}</p></div>
        <button onClick={signOut} title="Đăng xuất" aria-label="Đăng xuất"><LogOut size={18}/></button>
      </div>
    </div>
  </aside>
}
