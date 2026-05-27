import { useEffect, useRef, useState } from 'react'
import { recognizeFace } from '../api/attendanceApi'
import { getActiveSessions } from '../api/sessionApi'
import { getSettings } from '../api/settingsApi'

import AttendanceList from '../components/AttendanceList'
import CameraView from '../components/CameraView'
import CaptureButton from '../components/CaptureButton'
import CapturedImage from '../components/CapturedImage'
import RecognitionResult from '../components/RecognitionResult'

function AttendancePage() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const intervalRef = useRef(null)
  const processingRef = useRef(false)
  const wsRef = useRef(null)

  const [capturedImage, setCapturedImage] = useState('')
  const [result, setResult] = useState(null)
  const [attendanceList, setAttendanceList] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isAutoCapturing, setIsAutoCapturing] = useState(false)
  const [classId, setClassId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [activeSessions, setActiveSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [sessionLoading, setSessionLoading] = useState(false)
  const [autoCaptureInterval, setAutoCaptureInterval] = useState(3000)
  const [saveAttendanceSnapshots, setSaveAttendanceSnapshots] = useState(true)

  const appendAttendanceEntries = (students) => {
    if (!Array.isArray(students) || students.length === 0) return

    setAttendanceList((prev) => {
      const next = [...prev]

      students.forEach((studentItem) => {
        const studentId = studentItem.id || studentItem.studentId
        if (!studentId) return

        const alreadyAdded = next.some((entry) => entry.student?.id === studentId)
        if (alreadyAdded) return

        next.unshift({
          student: {
            id: studentId,
            name: studentItem.name || studentItem.fullName || studentItem.full_name,
          },
          confidence: studentItem.confidence,
          timestamp: new Date(),
          faceIndex: studentItem.faceIndex,
        })
      })

      return next
    })
  }

  const connectWebSocket = (sessionIdToConnect) => {
    if (!sessionIdToConnect) return

    if (wsRef.current) {
      try {
        wsRef.current.close()
      } catch (e) {}
      wsRef.current = null
    }

    const token = localStorage.getItem('token')
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
    const wsProtocol = base.startsWith('https') ? 'wss' : 'ws'
    const host = base.replace(/^https?:\/\//, '')
    const url = `${wsProtocol}://${host}/ws/${sessionIdToConnect}${token ? `?token=${token}` : ''}`

    try {
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onmessage = (ev) => {
        try {
          const payload = JSON.parse(ev.data)

          if (payload.type === 'RECOGNITION_SUCCESS' || payload.type === 'attendance.recognized') {
            const student = payload.student || payload.attendance?.student
            if (!student) return

            setError('')
            setResult(payload)
            appendAttendanceEntries([
              {
                id: student.id || student.studentId,
                name: student.name || student.fullName || student.full_name,
                confidence: payload.confidence ?? payload.attendance?.confidence,
                faceIndex: payload.faceIndex,
              },
            ])
            return
          }

          if (payload.type === 'RECOGNITION_BATCH_SUCCESS') {
            setError('')
            setResult(payload)
            appendAttendanceEntries(payload.students || [])
          }
        } catch (e) {
          console.error('Invalid WS message', e)
        }
      }

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null
        }
      }
    } catch (e) {
      console.error('WS connect failed', e)
    }
  }

  useEffect(() => {
    startCamera()
    fetchActiveSessions()
    fetchRecognitionSettings()

    return () => {
      stopCamera()
      stopAutoCapture()
      if (wsRef.current) {
        try {
          wsRef.current.close()
        } catch (e) {}
        wsRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (selectedSessionId) {
      connectWebSocket(selectedSessionId)
    }
  }, [selectedSessionId])

  const startCamera = async () => {
    try {
      setError('')

      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      const video = videoRef.current
      if (!video) return

      video.srcObject = stream
      video.onloadedmetadata = () => {
        video.play()
      }
    } catch (cameraError) {
      console.error('Error accessing camera:', cameraError)
      setError('Cannot access camera. Please allow camera permission.')
    }
  }

  const stopCamera = () => {
    const video = videoRef.current
    if (!video || !video.srcObject) return

    const tracks = video.srcObject.getTracks()
    tracks.forEach((track) => track.stop())
    video.srcObject = null
  }

  const startAutoCapture = () => {
    if (!selectedSessionId) {
      setError('Please select an active attendance session first.')
      return
    }
    if (intervalRef.current) return

    setIsAutoCapturing(true)
    intervalRef.current = setInterval(() => {
      captureFrame()
    }, autoCaptureInterval)
  }

  const stopAutoCapture = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    setIsAutoCapturing(false)
  }

  const captureFrame = async () => {
    if (!selectedSessionId) {
      setError('Please select an active attendance session first.')
      return
    }

    try {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return

      if (video.videoWidth === 0 || video.videoHeight === 0) {
        setError('Camera is not ready yet.')
        return
      }

      const context = canvas.getContext('2d')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      context.save()
      context.scale(-1, 1)
      context.drawImage(video, -canvas.width, 0, canvas.width, canvas.height)
      context.restore()

      const image = canvas.toDataURL('image/jpeg')
      if (saveAttendanceSnapshots) {
        setCapturedImage(image)
      } else {
        setCapturedImage('')
      }

      await sendImageToBackend(image)
    } catch (captureError) {
      console.error(captureError)
      setError('Failed to capture image.')
    }
  }

  const sendImageToBackend = async (image) => {
    if (processingRef.current) return

    try {
      processingRef.current = true
      setLoading(true)
      setError('')

      await recognizeFace({
        image,
        classId,
        sessionId,
      })
    } catch (apiError) {
      console.error(apiError)
      setError('Cannot connect to backend API.')
    } finally {
      processingRef.current = false
      setLoading(false)
    }
  }

  const fetchActiveSessions = async () => {
    try {
      setSessionLoading(true)
      setError('')

      const data = await getActiveSessions()
      const sessions = data.sessions || data || []

      setActiveSessions(sessions)

      if (sessions.length > 0 && !selectedSessionId) {
        const firstSession = sessions[0]
        setSelectedSessionId(firstSession.id)
        setClassId(firstSession.classId)
        setSessionId(firstSession.id)
      }
    } catch (loadError) {
      console.error(loadError)
      setError('Cannot load active attendance sessions.')
    } finally {
      setSessionLoading(false)
    }
  }

  const fetchRecognitionSettings = async () => {
    try {
      const data = await getSettings()
      setAutoCaptureInterval(data.autoCaptureInterval ?? 3000)
      setSaveAttendanceSnapshots(data.saveAttendanceSnapshots ?? true)
    } catch (loadError) {
      console.error(loadError)
    }
  }

  const handleSessionChange = (event) => {
    const newSessionId = event.target.value
    setSelectedSessionId(newSessionId)

    const selectedSession = activeSessions.find((session) => session.id === newSessionId)
    if (selectedSession) {
      setClassId(selectedSession.classId)
      setSessionId(selectedSession.id)
    }
  }

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Face Attendance System
        </h1>

        <p className='text-gray-500'>
          Real-time face recognition attendance.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-2xl'>
          {error}
        </div>
      )}

      <div className='bg-white p-5 rounded-xl shadow-md max-w-2xl'>
        <div className='flex items-center justify-between mb-4'>
          <h2 className='text-xl font-semibold'>
            Active Attendance Session
          </h2>

          <button
            onClick={fetchActiveSessions}
            disabled={sessionLoading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            {sessionLoading ? 'Loading...' : 'Reload Sessions'}
          </button>
        </div>

        {activeSessions.length === 0 ? (
          <div className='bg-yellow-100 text-yellow-800 p-4 rounded-lg'>
            No active session found. Please ask admin or teacher to start a session first.
          </div>
        ) : (
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <div>
              <label className='block font-semibold mb-2'>
                Select Session
              </label>

              <select
                value={selectedSessionId}
                onChange={handleSessionChange}
                className='w-full border rounded-lg px-3 py-2'
              >
                {activeSessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.sessionName} - {session.classId}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className='block font-semibold mb-2'>
                Current Class
              </label>

              <input
                value={classId}
                readOnly
                className='w-full border rounded-lg px-3 py-2 bg-gray-100'
              />
            </div>
          </div>
        )}
      </div>

      <CameraView videoRef={videoRef} />

      <CaptureButton onCapture={captureFrame} loading={loading} />

      <div className='flex gap-3'>
        <button
          onClick={startAutoCapture}
          disabled={isAutoCapturing}
          className='bg-green-500 text-white px-5 py-2 rounded-lg hover:bg-green-600 disabled:bg-gray-400'
        >
          Start Auto Attendance
        </button>

        <button
          onClick={stopAutoCapture}
          disabled={!isAutoCapturing}
          className='bg-red-500 text-white px-5 py-2 rounded-lg hover:bg-red-600 disabled:bg-gray-400'
        >
          Stop
        </button>
      </div>

      <canvas ref={canvasRef} className='hidden' />

      <CapturedImage capturedImage={capturedImage} />

      <RecognitionResult result={result} />

      <AttendanceList attendanceList={attendanceList} />
    </div>
  )
}

export default AttendancePage