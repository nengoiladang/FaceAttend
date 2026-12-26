import { captureCanvas, openCamera } from '../utils/camera'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, CalendarDays, Camera, CameraOff, Check, CircleAlert, CircleCheck,
  ClipboardList, Focus, LoaderCircle, RefreshCw, ScanFace, ShieldCheck, Sun, Users,
} from 'lucide-react'
import { challenge, jobResult, recognizeFace, sessionRecords, sessionSocket } from '../api/attendanceApi'
import { getActiveSessions } from '../api/sessionApi'
import { getSettings } from '../api/settingsApi'
import { asUTC, explain } from '../utils/recognition'
import ScanArt from '../components/ScanArt'

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

function mergeRecords(before, entries) {
  const map = new Map()
  for (const item of [...before, ...entries].sort((a, b) => b.time - a.time)) {
    if (!map.has(item.id)) map.set(item.id, item)
  }
  return Array.from(map.values())
}

function Roster({ records, connected, sessionId, failed }) {
  return <section className="card roster">
    <header><Users size={20}/><h2>Đã điểm danh</h2><b className="count">{records.length}</b></header>
    {failed && <p className="danger">Không tải được danh sách đầu phiên.</p>}
    {records.length === 0 ? <div className="empty">
      <span><ClipboardList size={31} strokeWidth={1.6}/></span>
      <strong>Chưa có sinh viên</strong>
      <p>Kết quả sẽ xuất hiện ở đây sau khi xác minh thành công.</p>
    </div> : <ul>{records.map(row => <li key={row.id}>
      <span className="initial">{row.name?.[0]}</span>
      <div><strong>{row.name}</strong><p>{row.code} · {row.time.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p></div>
      <Check size={18} color="var(--accent)"/>
    </li>)}</ul>}
    <footer><span className={connected ? 'dot live' : 'dot'} />{connected ? 'Cập nhật trực tiếp' : sessionId ? 'Đang kết nối lại…' : 'Chưa chọn phiên'}
      <Link to="/history">Lịch sử <ArrowRight size={14}/></Link></footer>
  </section>
}

function Station({ session }) {
  const camera = useRef(null)
  const generation = useRef(null)
  const pending = useRef(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [ready, setReady] = useState(false)
  const [lowLight, setLowLight] = useState(false)
  const [step, setStep] = useState('')
  const [direction, setDirection] = useState('')
  const [auto, setAuto] = useState(false)
  const [intervalMs, setIntervalMs] = useState(3000)
  const [feedback, setFeedback] = useState(null)
  const [records, setRecords] = useState([])
  const [connected, setConnected] = useState(false)
  const [historyFailed, setHistoryFailed] = useState(false)
  const sessionId = session?.id
  const classId = session?.classId

  useEffect(() => {
    let disposed = false
    let socket, retry
    if (!sessionId) return
    getSettings().then(data => setIntervalMs(data.autoCaptureInterval)).catch(() => {})
    function connect() {
      socket = sessionSocket(sessionId)
      socket.onopen = () => {
        if (disposed) return
        setConnected(true)
        loadHistory()
      }
      socket.onclose = () => {
        if (disposed) return
        setConnected(false)
        retry = setTimeout(connect, 3500)
      }
      socket.onmessage = event => {
        if (disposed) return
        const result = JSON.parse(event.data)
        if (result.sessionId !== sessionId) return
        if (pending.current?.id === result.jobId) pending.current.resolve(result)
        if (result.type === 'RECOGNITION_SUCCESS') {
          setRecords(prev => mergeRecords(prev, [{ ...result.student, code: result.student.studentCode, time: asUTC(result.timestamp) }]))
        }
      }
    }
    async function loadHistory() {
      try {
        const rows = await sessionRecords(sessionId)
        if (!disposed) {
          setHistoryFailed(false)
          setRecords(prev => mergeRecords(prev, rows.filter(r => r.status.toLowerCase() === 'present').map(r => ({
            id: r.student_id, name: r.student_name, code: r.student_code, time: asUTC(r.recognized_at || r.created_at),
          }))))
        }
      } catch { if (!disposed) setHistoryFailed(true) }
    }
    connect()
    const fallback = setTimeout(() => {
      if (socket.readyState !== WebSocket.OPEN) loadHistory()
    }, 1000)
    return () => {
      disposed = true
      clearTimeout(retry)
      clearTimeout(fallback)
      socket.close()
      generation.current = null
      pending.current?.resolve(null)
    }
  }, [sessionId])

  useEffect(() => {
    if (!cameraOn) return
    const video = camera.current
    let disposed = false
    let stream, meter
    async function start() {
      try {
        stream = await openCamera()
        if (disposed) return stream.getTracks().forEach(track => track.stop())
        video.srcObject = stream
        await video.play()
        if (disposed) return
        stream.getVideoTracks()[0].onended = () => {
          if (!disposed) {
            generation.current = null
            setReady(false)
            setCameraOn(false)
            setAuto(false)
            setStep('')
            setFeedback({ error: explain('CAMERA') })
          }
        }
        setReady(true)
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 16
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        meter = setInterval(() => {
          const w = video.videoWidth, h = video.videoHeight
          if (!w || !h) return
          ctx.drawImage(video, w / 3, h / 4, w / 3, h / 2, 0, 0, 16, 16)
          const pixels = ctx.getImageData(0, 0, 16, 16).data
          let sum = 0
          for (let i = 0; i < pixels.length; i += 4) sum += (pixels[i] + 2 * pixels[i+1] + pixels[i+2]) / 4
          setLowLight(sum / 256 < 62)
        }, 600)
      } catch {
        if (disposed) return
        setCameraOn(false)
        setFeedback({ error: explain('CAMERA') })
      }
    }
    start()
    return () => {
      disposed = true
      clearInterval(meter)
      stream?.getTracks().forEach(track => track.stop())
      video.srcObject = null
    }
  }, [cameraOn])

  async function receive(id, run) {
    const delivered = new Promise(resolve => { pending.current = { id, resolve } })
    try {
      for (let i = 0; i < 60 && run === generation.current; i++) {
        const message = await Promise.race([delivered, wait(2500)])
        if (message || run !== generation.current) return message
        // WebSocket might have disconnected or delivered the result before HTTP 202.
        const data = await jobResult(id)
        if (data.type) return data
      }
      throw new Error('TIMEOUT')
    } finally {
      if (pending.current?.id === id) pending.current = null
    }
  }

  async function scan() {
    const run = Symbol()
    generation.current = run
    const context = { classId, sessionId }
    setFeedback(null)
    setStep('start')
    try {
      const request = await challenge(context)
      if (run !== generation.current) return
      setDirection(request.direction)
      const images = []
      for (const phase of ['forward', 'turn', 'return']) {
        setStep(phase)
        await wait(phase === 'turn' ? 2000 : 1500)
        if (run !== generation.current) return
        images.push(captureCanvas(camera.current).toDataURL('image/jpeg', 0.91))
      }
      setStep('processing')
      const { job_id } = await recognizeFace({ ...context, images, challengeId: request.challengeId })
      if (run !== generation.current) return
      const data = await receive(job_id, run)
      if (!data || run !== generation.current) return
      if (data.type !== 'RECOGNITION_SUCCESS') throw new Error(data.error)
      setFeedback({ success: (data.alreadyCheckedIn ? 'Đã có mặt trước đó · ' : 'Đã điểm danh · ') + data.student.name })
      setRecords(prev => mergeRecords(prev, [{ ...data.student, code: data.student.studentCode, time: asUTC(data.timestamp) }]))
    } catch (e) {
      if (run !== generation.current) return
      const code = e.response?.data?.detail || e.message
      setFeedback({ error: explain(code) })
      if (['SESSION_CLOSED', 'SESSION_NOT_FOUND', 'NO_ENROLLMENT', 'CAMERA', 'PROCESSING_ERROR', 'TIMEOUT', 'QUEUE_ERROR'].includes(code) || e.isAxiosError) setAuto(false)
    } finally {
      if (run === generation.current) setStep('')
    }
  }

  const autoScan = useEffectEvent(scan)
  useEffect(() => {
    if (!auto || !ready || step || !sessionId) return
    const timer = setTimeout(() => autoScan(), intervalMs)
    return () => clearTimeout(timer)
  }, [auto, ready, step, sessionId, classId, intervalMs])

  function toggleCamera() {
    generation.current = null
    pending.current?.resolve(null)
    setCameraOn(!cameraOn)
    setAuto(false)
    setReady(false)
    setLowLight(false)
    setStep('')
    setFeedback(null)
  }

  const prompts = {
    start: 'Đang chuẩn bị…', forward: 'Nhìn thẳng vào camera', turn: direction === 'left' ? 'Quay nhẹ sang trái' : 'Quay nhẹ sang phải',
    return: 'Nhìn thẳng trở lại', processing: 'Đang xác minh…',
  }
  return <div className="station">
    <section className="card scanner">
      <div className="viewfinder grid-bg">
        <video ref={camera} autoPlay muted playsInline hidden={!ready} />
        {!ready && <ScanArt />}
        <span className="video-badge"><span className={ready ? 'dot live' : 'dot'}/>{ready ? 'Trực tiếp' : cameraOn ? 'Đang mở…' : 'Camera đang tắt'}</span>
        {ready && <div className="oval" />}
        {ready && lowLight && <span className="light"><Sun size={15}/> Cần thêm sáng</span>}
        <div className="prompt" aria-live="polite" key={step}>
          {step === 'turn' && (direction === 'left' ? <ArrowLeft/> : <ArrowRight/>)}
          {step === 'processing' && <LoaderCircle className="spin"/>}
          {prompts[step] || (ready ? 'Đặt khuôn mặt vào khung' : 'Bật camera để bắt đầu')}
        </div>
        {['forward','turn','return'].includes(step) && <div key={step} className="progress" style={{animationDuration:step === 'turn' ? '2s' : '1.5s'}}/>}
      </div>
      <div className="controls">
        <button className={'btn ' + (cameraOn ? 'secondary' : 'primary')} onClick={toggleCamera} disabled={step === 'processing'}>
          {cameraOn ? <CameraOff size={18}/> : <Camera size={18}/>}{cameraOn ? 'Tắt camera' : 'Bật camera'}
        </button>
        <button className={'btn ' + (cameraOn ? 'primary' : 'secondary')} disabled={!ready || !session || !!step || auto} onClick={scan}>
          <ScanFace size={18}/>{step ? 'Đang quét' : 'Điểm danh'}
        </button>
        <label className="auto"><input type="checkbox" checked={auto} disabled={!ready || !session}
          onChange={e => { setAuto(e.target.checked); if (e.target.checked && !step) scan() }} />Tự động</label>
      </div>
      <div className={'notice ' + (feedback?.error ? 'warning' : feedback?.success ? 'positive' : '')} role="status">
        {feedback?.error ? <CircleAlert/> : feedback?.success ? <CircleCheck/> : <ShieldCheck/>}
        {feedback?.error || feedback?.success || 'Mỗi lượt một người. Nhìn thẳng, quay đầu theo hướng dẫn rồi nhìn lại camera.'}
      </div>
    </section>
    <Roster records={records} sessionId={sessionId} connected={connected} failed={historyFailed}/>
  </div>
}

export default function AttendancePage() {
  const [sessions, setSessions] = useState([])
  const [id, setId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  async function reload() {
    setLoading(true)
    try {
      const data = await getActiveSessions()
      setSessions(data.sessions)
      setId(prev => data.sessions.some(s => s.id === prev) ? prev : data.sessions[0]?.id || '')
      setError(false)
    } catch { setError(true) } finally { setLoading(false) }
  }
  useEffect(() => { const timer = setTimeout(reload, 0); return () => clearTimeout(timer) }, [])
  const session = sessions.find(s => s.id === id)
  return <>
    <header className="page-heading"><div>
      <h1>Điểm danh</h1>
      <p>Xác minh khuôn mặt sinh viên trong phiên đang mở.</p>
    </div><div className="date"><CalendarDays size={17}/>{new Date().toLocaleDateString('vi-VN', {weekday:'long', day:'2-digit', month:'2-digit', year:'numeric'})}</div></header>
    <div className="session-bar card">
      <Focus className="accent" size={21}/>
      <label htmlFor="session">Phiên điểm danh</label>
      {session ? <select id="session" value={id} onChange={e => setId(e.target.value)} disabled={loading}>
        {sessions.map(s => <option key={s.id} value={s.id}>{s.classId} · {s.sessionName}{sessions.length > 1 ? " (" + s.id + ")" : ""}</option>)}
      </select> : <div className="muted">{loading ? 'Đang tải…' : error ? 'Không tải được phiên.' : <Link to="/sessions">Chưa có phiên. Mở phiên mới →</Link>}</div>}
      {session && <span className="active-chip"><span className="dot live"/>Đang mở</span>}
      <button className="icon-btn" onClick={reload} disabled={loading} title="Tải lại phiên" aria-label="Tải lại phiên"><RefreshCw className={loading ? 'spin' : ''} size={17}/></button>
    </div>
    {error && session && <p role="alert" className="danger">Không cập nhật được phiên. Hãy thử lại.</p>}
    <Station key={id} session={session}/>
  </>
}
