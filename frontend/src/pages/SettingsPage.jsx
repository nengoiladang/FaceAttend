import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { getSettings, updateSettings } from '../api/settingsApi'
import useInitialLoad from '../utils/useInitialLoad'

const defaults = {
  confidenceThreshold: 0.75, autoCaptureInterval: 3000, duplicatePrevention: true,
  recognitionCooldown: 30, saveUnknownFaces: true, saveAttendanceSnapshots: true, maxFacesPerFrame: 1,
}

export default function SettingsPage() {
  const [values, setValues] = useState(defaults)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  useInitialLoad(async () => {
    try { setValues(await getSettings()) }
    catch { setMessage('Không tải được cấu hình hiện tại.') }
    finally { setBusy(false) }
  })

  function change(e) {
    const { name, type, checked, value } = e.target
    setValues(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : Number(value) }))
    setMessage('')
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      setValues(await updateSettings(values))
      setMessage('Đã lưu cài đặt. Tải lại trang điểm danh để áp dụng thời gian chờ tự động.')
    } catch { setMessage('Không lưu được cài đặt.') }
    finally { setBusy(false) }
  }

  return <div className="space-y-6">
    <header><h1>Cài đặt</h1><p className="muted">Điều chỉnh nhận diện, tần suất và lưu trữ ảnh.</p></header>
    <form onSubmit={save} className="space-y-5 shadow-md">
      <h2>Nhận diện khuôn mặt</h2>
      <p className="notice"><ShieldCheck/>Mỗi lượt chỉ xác minh một khuôn mặt. Cả hai ảnh chính diện đều phải đạt ngưỡng.</p>
      <label className="block">Ngưỡng tương đồng cosine · {values.confidenceThreshold.toFixed(2)}
        <input className="block w-full mt-3" type="range" min="0" max="1" step=".01" name="confidenceThreshold" value={values.confidenceThreshold} onChange={change}/>
      </label>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <label>Khoảng nghỉ giữa các lượt tự động (ms)<input className="w-full mt-2 px-3" name="autoCaptureInterval" type="number" required min="500" value={values.autoCaptureInterval} onChange={change}/></label>
        <label>Thời gian chờ cho cùng sinh viên (giây)<input className="w-full mt-2 px-3" name="recognitionCooldown" type="number" required min="0" value={values.recognitionCooldown} onChange={change}/></label>
      </div>
      <h2 className="pt-5 border-t">Bản ghi và ảnh</h2>
      {[
        ['duplicatePrevention','Chỉ ghi một lần cho mỗi sinh viên trong phiên'],
        ['saveAttendanceSnapshots','Lưu một ảnh chính diện khi điểm danh thành công'],
        ['saveUnknownFaces','Lưu một ảnh nếu đã xác minh người thật nhưng chưa khớp danh tính'],
      ].map(([key,title]) => <label key={key} className="flex items-center gap-3">
        <input type="checkbox" className="w-4 h-4" checked={values[key]} name={key} onChange={change}/>{title}
      </label>)}
      {message && <p role="status">{message}</p>}
      <div className="flex gap-3">
        <button className="btn primary" disabled={busy}>Lưu cài đặt</button>
        <button className="btn secondary" type="button" onClick={() => {setValues(defaults); setMessage('')}}>Đặt lại mặc định</button>
      </div>
    </form>
  </div>
}
