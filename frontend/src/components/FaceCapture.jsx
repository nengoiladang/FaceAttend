import { useEffect, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { captureCanvas, openCamera } from '../utils/camera'
import { explain } from '../utils/recognition'

export default function FaceCapture({ student, close, register }) {
  const dialog = useRef(null)
  const video = useRef(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    const modal = dialog.current
    const element = video.current
    let stream, disposed = false
    modal.showModal()
    async function start() {
      try {
        stream = await openCamera()
        if (disposed) return stream.getTracks().forEach(t => t.stop())
        element.srcObject = stream
        await element.play()
        if (!disposed) setReady(true)
      } catch {
        if (!disposed) setError(explain('CAMERA'))
      }
    }
    start()
    return () => {
      disposed = true
      stream?.getTracks().forEach(t => t.stop())
      element.srcObject = null
      modal.close()
    }
  }, [])

  function capture() {
    try {
      const canvas = captureCanvas(video.current)
      canvas.toBlob(blob => {
        if (!blob) return setError('Không chụp được ảnh.')
        setPreview({ url: canvas.toDataURL('image/jpeg', 0.94), file: new File([blob], 'webcam.jpg', { type: 'image/jpeg' }) })
      }, 'image/jpeg', 0.94)
    } catch { setError(explain('CAMERA')) }
  }

  return <dialog className="face-dialog card" ref={dialog} onCancel={close} aria-labelledby="capture-title">
    <div className="flex items-center justify-between gap-3">
      <h2 id="capture-title">Đăng ký ảnh · {student.fullName}</h2>
      <button className="icon-btn" onClick={close} aria-label="Đóng"><X size={16}/></button>
    </div>
    <p className="muted my-3">Nhìn thẳng, để trọn khuôn mặt trong khung và tránh ngược sáng.</p>
    <video ref={video} autoPlay muted playsInline hidden={!!preview}/>
    {preview && <img src={preview.url} alt="Ảnh vừa chụp" />}
    {error && <p className="danger" role="alert">{error}</p>}
    <div className="flex gap-3 mt-4 justify-end">
      {preview ? <>
        <button className="btn secondary" onClick={() => setPreview(null)}>Chụp lại</button>
        <button className="btn primary" onClick={() => { register(preview.file); close() }}>Dùng ảnh này</button>
      </> : <button className="btn primary" disabled={!ready} onClick={capture}><Camera size={18}/>Chụp ảnh</button>}
    </div>
  </dialog>
}
