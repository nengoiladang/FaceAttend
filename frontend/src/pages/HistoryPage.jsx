import useInitialLoad from '../utils/useInitialLoad'
import { asUTC } from '../utils/recognition'
import { useMemo, useState } from 'react'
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
    } catch (fetchError) {
      console.error(fetchError)
      setError('Không tải được bộ lọc.')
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
          ? `Không tải được lịch sử: ${backendMessage}`
          : 'Không tải được lịch sử.'
      )
    } finally {
      setLoading(false)
    }
  }

  const clearFilters = () => {
    setClassId('')
    setSessionId('')
    fetchHistory({ classId: '', sessionId: '' })
  }

  const handleClassChange = (event) => {
    const nextClassId = event.target.value
    setClassId(nextClassId)
    fetchHistory({classId:nextClassId, sessionId:''})
    setSessionId('')
  }

  const handleSessionChange = (event) => {
    setSessionId(event.target.value)
  }

  useInitialLoad(() => Promise.all([fetchFilters(), fetchHistory()]))

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Lịch sử điểm danh
        </h1>

        <p className='text-gray-500'>
          Tra cứu kết quả theo lớp và phiên điểm danh.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      <div className='bg-white rounded-xl shadow-md p-6 max-w-4xl'>
        <h2 className='text-2xl font-semibold mb-4'>
          Bộ lọc
        </h2>

        <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Mã lớp
            </label>

            <select
              value={classId}
              onChange={handleClassChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={filterLoading}
            >
              <option value=''>Tất cả lớp</option>
              {classes.map((classItem) => (
                <option key={classItem.id} value={classItem.id}>
                  {classItem.id} - {classItem.name || classItem.className || 'Lớp chưa đặt tên'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Phiên
            </label>

            <select
              value={sessionId}
              onChange={handleSessionChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={filterLoading || selectedClassSessions.length === 0}
            >
              <option value=''>Tất cả phiên</option>
              {selectedClassSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.id} - {session.sessionName || session.session_name || 'Phiên chưa đặt tên'}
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
              {loading ? 'Đang tải…' : 'Tìm kiếm'}
            </button>

            <button
              onClick={clearFilters}
              disabled={loading}
              className='bg-gray-600 text-white px-5 py-2 rounded-lg hover:bg-gray-700 disabled:bg-gray-400'
            >
              Đặt lại
            </button>
          </div>
        </div>
      </div>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex items-center justify-between mb-4'>
          <h2 className='text-2xl font-semibold'>
            Kết quả
          </h2>

          <button
            onClick={() => fetchHistory()}
            disabled={loading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            Tải lại
          </button>
        </div>

        {loading && (
          <p className='text-gray-500'>
            Đang tải lịch sử…
          </p>
        )}

        {!loading && history.length === 0 && (
          <p className='text-gray-500'>
            Chưa có bản ghi.
          </p>
        )}

        {history.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
                  <th className='text-left p-3 border-b'>
                    Ngày
                  </th>

                  <th className='text-left p-3 border-b'>
                    Thời gian
                  </th>

                  <th className='text-left p-3 border-b'>
                    Mã lớp
                  </th>

                  <th className='text-left p-3 border-b'>
                    Phiên
                  </th>

                  <th className='text-left p-3 border-b'>
                    Mã sinh viên
                  </th>

                  <th className='text-left p-3 border-b'>
                    Họ và tên
                  </th>

                  <th className='text-left p-3 border-b'>
                    Trạng thái
                  </th>

                  <th className='text-left p-3 border-b'>
                    Tương đồng
                  </th>
                </tr>
              </thead>

              <tbody>
                {history.map((item, index) => {
                  const recognizedAt = item.recognized_at || item.created_at || item.createdAt || ''
                  const recognizedDate = recognizedAt ? asUTC(recognizedAt) : null

                  return (
                    <tr key={item.id || index}>
                      <td className='p-3 border-b'>
                        {recognizedDate ? recognizedDate.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {recognizedDate ? recognizedDate.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.class_id || item.classId || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.session_id || item.sessionId || '-'}
                      </td>

                      <td className='p-3 border-b'>
                        {item.student_code || item.student_id || '-'}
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
                          {item.status?.toLowerCase() === 'present' ? 'Có mặt' : item.status}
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
