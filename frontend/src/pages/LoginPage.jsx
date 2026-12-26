import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Mail, LockKeyhole, GraduationCap, UserRound, ShieldCheck } from 'lucide-react'
import { login } from '../api/authApi'
import { saveAuthData } from '../utils/authStorage'
import FaceMark from '../components/FaceMark'
import ScanArt from '../components/ScanArt'

const roles = [
  ['teacher', 'Giảng viên', GraduationCap], ['admin', 'Quản trị viên', ShieldCheck], ['student', 'Sinh viên', UserRound],
].filter(([role]) => !import.meta.env.VITE_VISIBLE_ROLES || import.meta.env.VITE_VISIBLE_ROLES.split(',').includes(role))

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await login({ email: email.trim(), password })
      if (!roles.some(([role]) => data.user.role === role)) {
        setError(data.user.role === 'student' ? 'Sinh viên đăng nhập tại cổng 5173.' : 'Giảng viên và quản trị viên đăng nhập tại cổng 5174.')
        return
      }
      saveAuthData(data)
      navigate(data.user.role === 'student' ? '/dashboard' : '/attendance', { replace: true })
    } catch (e) {
      setError(e.response?.status === 401 ? 'Email hoặc mật khẩu chưa đúng.' : 'Không kết nối được với máy chủ.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="login">
    <section className="login-visual grid-bg">
      <FaceMark />
      <ScanArt />
      <div><h1>Điểm danh bằng khuôn mặt</h1><p>Xác minh từng sinh viên và theo dõi sĩ số theo thời gian thực.</p></div>
    </section>
    <div className="login-side">
      <form onSubmit={submit}>
        <FaceMark />
        <div className="eyebrow">{roles.length === 1 ? 'Cổng sinh viên' : roles.length === 2 ? 'Cổng giảng viên & quản trị' : 'Hệ thống điểm danh'}</div>
        <h2>Đăng nhập</h2>
        <p className="muted">Sử dụng tài khoản được nhà trường cấp.</p>
        <label htmlFor="email">Email</label>
        <div className="field"><Mail size={18}/><input id="email" type="email" autoComplete="username" required value={email}
          onChange={e => setEmail(e.target.value)} placeholder="ten@truong.edu.vn" /></div>
        <label htmlFor="password">Mật khẩu</label>
        <div className="field"><LockKeyhole size={18}/><input id="password" type={visible ? 'text' : 'password'} required autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)} placeholder="Nhập mật khẩu" />
          <button type="button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
        </div>
        {error && <p role="alert" className="danger">{error}</p>}
        <button className="btn primary" disabled={loading}>{loading ? 'Đang đăng nhập…' : 'Đăng nhập'} <ArrowRight size={18}/></button>
        <div className="demo-label">Điền tài khoản demo</div>
        <div className="demo-buttons">
          {roles.map(([role, title, Icon]) => <button type="button" className="btn secondary" key={role}
            onClick={() => { setEmail(role + '@gmail.com'); setPassword('123456'); setError('') }}>
            <Icon size={18}/>{title}</button>)}
        </div>
      </form>
    </div>
  </main>
}
