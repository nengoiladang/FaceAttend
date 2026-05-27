import { useEffect, useMemo, useState } from 'react'
import { getAttendanceHistory } from '../api/historyApi'
import { getClasses } from '../api/classApi'
import { getSessions } from '../api/sessionApi'

function HistoryPage() {
  const [history, setHistory] = useState([])
  const [classes, setClasses] = useState([])
  const [sessions, setSessions] = useState([])
  const [classId, setClassId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [loading, setLoading] = useState(false)
  const [filterLoading, setFilterLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedClassSessions = useMemo(() => {
    if (!classId) return sessions
    return sessions.filter((session) => session.classId === classId)
  }, [sessions, classId])

  const fetchFilters = async () => {
    try {
      setFilterLoading(true)
      const [classData, sessionData] = await Promise.all([
        getClasses(),
        getSessions(),
      ])

      const classList = Array.isArray(classData) ? classData : []
      const sessionList = sessionData.sessions || sessionData || []

      setClasses(classList)
      setSessions(sessionList)

      if (!classId && classList.length > 0) {
        setClassId(classList[0].id)
      }
    } catch (fetchError) {
      console.error(fetchError)
      setError('Cannot load class/session filters.')
    } finally {
      setFilterLoading(false)
    }
  }

  const fetchHistory = async (overrides = {}) => {
    try {
      setLoading(true)
      setError('')

      const data = await getAttendanceHistory({
        classId: overrides.classId ?? classId,
        sessionId: overrides.sessionId ?? sessionId,
      })

      const records = data.data || data.history || data || []
      setHistory(records)
    } catch (fetchError) {
      console.error(fetchError)
      const backendMessage = fetchError.response?.data?.detail
      setError(
        backendMessage
          ? `Cannot load attendance history: ${backendMessage}`
          : 'Cannot load attendance history.'
      )
    } finally {
      setLoading(false)
    }
  }

  const clearFilters = () => {
    const firstClassId = classes[0]?.id || ''
    setClassId(firstClassId)
    setSessionId('')
    fetchHistory({ classId: firstClassId, sessionId: '' })
  }

  const handleClassChange = (event) => {
    const nextClassId = event.target.value
    setClassId(nextClassId)
    setSessionId('')
  }

  const handleSessionChange = (event) => {
    setSessionId(event.target.value)
  }

  useEffect(() => {
    fetchFilters()
  }, [])

  useEffect(() => {
    if (classId) {
      fetchHistory({ classId, sessionId: '' })
    }
  }, [classId])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Attendance History
        </h1>

        <p className='text-gray-500'>
          View attendance records by class and session.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      <div className='bg-white rounded-xl shadow-md p-6 max-w-4xl'>
        <h2 className='text-2xl font-semibold mb-4'>
          Filters
        </h2>

        <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Class ID
            </label>

            <select
              value={classId}
              onChange={handleClassChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={filterLoading}
            >
              <option value=''>Select a class</option>
              {classes.map((classItem) => (
                <option key={classItem.id} value={classItem.id}>
                  {classItem.id} - {classItem.name || classItem.className || 'Unnamed class'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Session
            </label>

            <select
              value={sessionId}
              onChange={handleSessionChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={filterLoading || selectedClassSessions.length === 0}
            >
              <option value=''>All sessions</option>
              {selectedClassSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.id} - {session.sessionName || session.session_name || 'Unnamed session'}
                </option>
              ))}
            </select>
          </div>

          <div className='flex items-end gap-3'>
            <button
              onClick={() => fetchHistory()}
              disabled={loading}
              className='bg-blue-500 text-white px-5 py-2 rounded-lg hover:bg-blue-600 disabled:bg-gray-400'
            >
              {loading ? 'Loading...' : 'Search'}
            </button>

            <button
              onClick={clearFilters}
              disabled={loading}
              className='bg-gray-600 text-white px-5 py-2 rounded-lg hover:bg-gray-700 disabled:bg-gray-400'
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex items-center justify-between mb-4'>
          <h2 className='text-2xl font-semibold'>
            Records
          </h2>

          <button
            onClick={() => fetchHistory()}
            disabled={loading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            Refresh
          </button>
        </div>

        {loading && (
          <p className='text-gray-500'>
            Loading attendance history...
          </p>
        )}

        {!loading && history.length === 0 && (
          <p className='text-gray-500'>
            No attendance records found.
          </p>
        )}

        {history.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
                  <th className='text-left p-3 border-b'>
                    Date
                  </th>

                  <th className='text-left p-3 border-b'>
                    Time
                  </th>

                  <th className='text-left p-3 border-b'>
                    Class ID
                  </th>

                  <th className='text-left p-3 border-b'>
                    Session
                  </th>

                  <th className='text-left p-3 border-b'>
                    Student ID
                  </th>

                  <th className='text-left p-3 border-b'>
                    Full Name
                  </th>

                  <th className='text-left p-3 border-b'>
                    Status
                  </th>

                  <th className='text-left p-3 border-b'>
                    Confidence
                  </th>
                </tr>
              </thead>

              <tbody>
                {history.map((item, index) => {
                  const recognizedAt = item.recognized_at || item.created_at || item.createdAt || ''
                  const recognizedDate = recognizedAt ? new Date(recognizedAt) : null

                  return (
                    <tr key={item.id || index}>
                      <td className='p-3 border-b'>
                        {recognizedDate ? recognizedDate.toLocaleDateString() : '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {recognizedDate ? recognizedDate.toLocaleTimeString() : '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.class_id || item.classId || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.session_id || item.sessionId || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.student_id || item.studentId || item.student?.studentId || item.student?.id || item.student_code || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.student_name || item.student?.fullName || item.student?.full_name || item.student?.name || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        <span
                          className={
                            item.status === 'present' || item.status === 'PRESENT'
                              ? 'bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-semibold'
                              : 'bg-red-100 text-red-700 px-3 py-1 rounded-full text-sm font-semibold'
                          }
                        >
                          {item.status || 'UNKNOWN'}
                        </span>
                      </td>

                      <td className='p-3 border-b'>
                        {typeof item.confidence === 'number'
                          ? `${Math.round(item.confidence * 100)}%`
                          : '-'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default HistoryPage
