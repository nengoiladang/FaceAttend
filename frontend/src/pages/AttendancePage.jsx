import { useEffect, useRef, useState } from 'react'
import { recognizeFace } from '../api/attendanceApi'
import { getActiveSessions } from '../api/sessionApi'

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

  const [capturedImage, setCapturedImage] =
    useState('')
  const [result, setResult] = useState(null)
  const [attendanceList, setAttendanceList] =
    useState([])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [isAutoCapturing, setIsAutoCapturing] =
    useState(false)


  const [classId, setClassId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [activeSessions, setActiveSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [sessionLoading, setSessionLoading] = useState(false)

  useEffect(() => {
    startCamera()
    fetchActiveSessions()

    return () => {
      stopCamera()
      stopAutoCapture()
    }
  }, [])


  const startCamera = async () => {
    try {
      setError('')

      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: true,
        })

      const video = videoRef.current

      if (!video) return

      video.srcObject = stream

      video.onloadedmetadata = () => {
        video.play()
      }
    } catch (error) {
      console.error(
        'Error accessing camera:',
        error
      )

      setError(
        'Cannot access camera. Please allow camera permission.'
      )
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
    }, 3000)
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

      if (
        video.videoWidth === 0 ||
        video.videoHeight === 0
      ) {
        setError('Camera is not ready yet.')
        return
      }

      const context = canvas.getContext('2d')

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      context.save()

      context.scale(-1, 1)

      context.drawImage(
        video,
        -canvas.width,
        0,
        canvas.width,
        canvas.height
      )

      context.restore()

      const image =
        canvas.toDataURL('image/jpeg')

      setCapturedImage(image)

      await sendImageToBackend(image)
    } catch (error) {
      console.error(error)

      setError('Failed to capture image.')
    }
  }


  const sendImageToBackend = async (image) => {
    if (processingRef.current) return

    try {
      processingRef.current = true
      setLoading(true)
      setError('')

      const data = await recognizeFace({
        image,
        classId,
        sessionId,
      })

      setResult(data)

      if (!data || !data.student) {
        return
      }

      setAttendanceList((prev) => {
        const studentId = data.student?.id

        const existed = prev.some(
          (entry) => entry.student?.id === studentId
        )

        if (studentId && existed) {
          return prev
        }

        return [
          {
            student: data.student,
            confidence: data.confidence,
            timestamp: new Date(),
          },
          ...prev,
        ]
      })
    } catch (error) {
      console.error(error)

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
    } catch (error) {
      console.error(error)
      setError('Cannot load active attendance sessions.')
    } finally {
      setSessionLoading(false)
    }
  }

  const handleSessionChange = (event) => {
    const newSessionId = event.target.value

    setSelectedSessionId(newSessionId)

    const selectedSession = activeSessions.find(
      (session) => session.id === newSessionId
    )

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
                  <option
                    key={session.id}
                    value={session.id}
                  >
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

      <CaptureButton
        onCapture={captureFrame}
        loading={loading}
      />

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

      <canvas
        ref={canvasRef}
        className='hidden'
      />

      <CapturedImage
        capturedImage={capturedImage}
      />

      <RecognitionResult
        result={result}
      />

      <AttendanceList
        attendanceList={attendanceList}
      />
    </div>
  )
}

export default AttendancePage