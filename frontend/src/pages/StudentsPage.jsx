import { useEffect, useState } from 'react'
import FaceCapture from '../components/FaceCapture'
import { Camera, ImagePlus, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { getStudents, createStudent, deleteStudent, registerStudentFace } from '../api/studentApi'
import { getClasses } from '../api/classApi'
import { jobResult } from '../api/attendanceApi'
import { explain } from '../utils/recognition'
import useInitialLoad from '../utils/useInitialLoad'

export default function StudentsPage() {
  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [capturing, setCapturing] = useState(null)
  const [jobs, setJobs] = useState({})

  async function refresh() {
    setBusy(true)
    setError('')
    try {
      const [people, courses] = await Promise.all([getStudents(), getClasses()])
      setStudents(people)
      setClasses(courses)
    } catch { setError('Không tải được danh sách sinh viên và lớp học.') }
    finally { setBusy(false) }
  }
  useInitialLoad(refresh)

  useEffect(() => {
    if (!Object.keys(jobs).length) return
    let stopped = false
    const timer = setTimeout(async () => {
      const next = { ...jobs }
      for (const [id, { job, started }] of Object.entries(jobs)) {
        try {
          const data = await jobResult(job)
          if (stopped) return
          if (data.status === 'pending' && Date.now() - started < 150000) continue
          const ok = data.type === 'FACE_REGISTRATION_SUCCESS'
          setStudents(prev => prev.map(s => s.id === id ? { ...s, face_status: ok ? 'completed' : 'failed' } : s))
          if (!ok) setError(explain(data.error || 'TIMEOUT'))
          delete next[id]
        } catch {
          if (stopped) return
          setError('Không đọc được trạng thái đăng ký. Hãy tải lại danh sách.')
          delete next[id]
        }
      }
      if (!stopped) setJobs(next)
    }, 1800)
    return () => { stopped = true; clearTimeout(timer) }
  }, [jobs])

  async function upload(id, file) {
    if (!file?.size) return
    setError('')
    try {
      const data = await registerStudentFace(id, file)
      setJobs(prev => ({ ...prev, [id]: { job: data.job_id, started: Date.now() } }))
    } catch (e) { setError(explain(e.response?.data?.detail)) }
  }

  async function add(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const person = await createStudent(Object.fromEntries(form))
      setStudents(prev => [person, ...prev])
      setShowForm(false)
      await upload(person.id, form.get('face'))
    } catch (e) {
      setError(e.response?.status === 409 ? 'Mã sinh viên hoặc email đã tồn tại.' : 'Không tạo được sinh viên.')
    } finally { setBusy(false) }
  }

  async function remove(student) {
    if (!window.confirm('Xóa sinh viên ' + student.fullName + ' và mẫu khuôn mặt?')) return
    try {
      const result = await deleteStudent(student.id)
      setStudents(prev => prev.filter(s => s.id !== student.id))
      if (!result.qdrant_deleted && student.face_status === 'completed') setError('Đã xóa hồ sơ. Không xác nhận được việc xóa vector.')
    } catch { setError('Không xóa được sinh viên.') }
  }

  const visible = students.filter(s => (s.fullName + ' ' + s.studentCode).toLowerCase().includes(search.toLowerCase()))
  return <div className="space-y-6">
    <header className="page-heading flex-wrap"><div><h1>Sinh viên</h1>
      <p>Quản lý hồ sơ và ảnh dùng để đối chiếu khi điểm danh.</p></div>
      <button className="btn primary" onClick={() => setShowForm(!showForm)}>{showForm ? <><X size={16}/>Đóng</> : <><Plus size={17}/>Thêm sinh viên</>}</button>
    </header>
    {error && <p role="alert" className="notice warning">{error}</p>}
    {showForm && <form className="shadow-md space-y-5" onSubmit={add}>
      <h2>Hồ sơ mới</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[['studentCode','Mã sinh viên'],['fullName','Họ và tên'],['email','Email','email'],['password','Mật khẩu','password']].map(([name,label,type]) =>
          <label key={name}>{label}<input className="w-full px-3 mt-1.5 font-normal" name={name} type={type || 'text'} required={name !== 'email'}/></label>)}
        <label>Lớp học<select name="classId" className="w-full px-3 mt-1.5" required>
          {classes.map(c => <option key={c.id} value={c.id}>{c.id} · {c.name}</option>)}
        </select></label>
        <label>Ảnh chân dung<input name="face" className="w-full px-3 pt-2 mt-1.5" type="file" accept="image/jpeg,image/png"/></label>
      </div>
      <button className="btn primary" disabled={busy}>Lưu hồ sơ</button>
    </form>}
    <section className="shadow-md">
      <header className="flex items-center gap-3 flex-wrap mb-5">
        <h2 className="mr-auto">Danh sách sinh viên · {students.length}</h2>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc mã" className="px-3"/>
        <button onClick={refresh} disabled={busy} aria-label="Tải lại" className="icon-btn"><RefreshCw size={16}/></button>
      </header>
      <p className="notice mb-5"><ImagePlus/>Chọn ảnh JPEG hoặc PNG, tối đa 8 MB. Chỉ một người, nhìn thẳng và đủ sáng. Nếu đã đăng ký ở phiên bản cũ, hãy tải lại ảnh.</p>
      <div className="overflow-x-auto">
        <table className="w-full"><thead><tr>{['Mã sinh viên','Họ và tên','Lớp học','Khuôn mặt','Thao tác'].map(t => <th key={t}>{t}</th>)}</tr></thead>
          <tbody>{visible.map(s => {
            const registered = s.face_status === 'completed' && s.face_image_url?.includes('/facejob-')
            return <tr key={s.id}><td>{s.studentCode}</td><td><strong>{s.fullName}</strong><p className="muted">{s.email}</p></td>
              <td>{s.classIds.join(', ') || '—'}</td>
              <td className={registered ? 'accent' : 'muted'}>{jobs[s.id] ? 'Đang xử lý…' : registered ? 'Đã đăng ký' : s.face_status === 'failed' ? 'Cần thử lại' : s.face_image_url ? 'Cần cập nhật' : 'Chưa có ảnh'}</td>
              <td><div className="flex gap-2 items-center">
                <button className="icon-btn" title="Chụp từ webcam" aria-label={'Chụp ảnh ' + s.fullName} disabled={!!jobs[s.id]}
                  onClick={() => setCapturing(s)}><Camera size={17}/></button>
                <label className="btn secondary relative cursor-pointer focus-within:ring-2">
                  <ImagePlus size={16}/>{registered ? 'Đổi ảnh' : 'Đăng ký ảnh'}
                  <input type="file" className="sr-only" disabled={!!jobs[s.id]} accept="image/jpeg,image/png"
                    onChange={e => { upload(s.id, e.target.files[0]); e.target.value = '' }}/>
                </label>
                <button className="icon-btn" aria-label={'Xóa ' + s.fullName} disabled={!!jobs[s.id]} onClick={() => remove(s)}><Trash2 size={16}/></button>
              </div></td></tr>
          })}</tbody></table>
      </div>
      {!visible.length && <p className="py-6 muted">{busy ? 'Đang tải…' : 'Không có sinh viên phù hợp.'}</p>}
    </section>
    {capturing && <FaceCapture student={capturing} close={() => setCapturing(null)}
      register={file => upload(capturing.id, file)} />}
  </div>
}
