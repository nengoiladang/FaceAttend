import useInitialLoad from '../utils/useInitialLoad'
import { useMemo, useState } from 'react'
import {
  getSessions,
  createSession,
  startSession,
  closeSession,
  deleteSession,
} from '../api/sessionApi'
import { getClasses } from '../api/classApi'

function SessionsPage() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [classes, setClasses] = useState([])
  const [classLoading, setClassLoading] = useState(false)

  const [form, setForm] = useState({
    sessionName: '',
    classId: '',
  })

  const fetchSessions = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getSessions()

      setSessions(data.sessions || data || [])
    } catch (error) {
      console.error(error)
      setError('Không tải được danh sách phiên.')
    } finally {
      setLoading(false)
    }
  }

  const fetchClasses = async () => {
    try {
      setClassLoading(true)

      const data = await getClasses()
      setClasses(data || [])

      if (!form.classId && data.length > 0) {
        setForm((prev) => ({
          ...prev,
          classId: data[0].id,
        }))
      }
    } catch (error) {
      console.error(error)
      setError('Không tải được lớp học.')
    } finally {
      setClassLoading(false)
    }
  }

  const filteredSessions = useMemo(() => {
    return sessions.filter((session) => {
      const text = `${session.sessionName || ''} ${session.classId || ''}`.toLowerCase()

      const matchKeyword = text.includes(keyword.toLowerCase())

      const matchStatus =
        statusFilter === 'all' || session.status === statusFilter

      return matchKeyword && matchStatus
    })
  }, [sessions, keyword, statusFilter])

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!form.sessionName || !form.classId) {
      setError('Nhập tên phiên và chọn lớp.')
      return
    }

    try {
      setLoading(true)
      setError('')

      await createSession({
        sessionName: form.sessionName,
        classId: form.classId,
      })

      setForm({
        sessionName: '',
        classId: '',
      })

      await fetchSessions()
    } catch (error) {
      console.error(error)
      const backendMessage = error.response?.data?.detail
      setError(
        backendMessage
          ? `Không thể tạo phiên: ${backendMessage}`
          : 'Không thể tạo phiên.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleStart = async (sessionId) => {
    try {
      setLoading(true)
      setError('')

      await startSession(sessionId)

      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                status: 'ACTIVE',
              }
            : session
        )
      )
    } catch (error) {
      console.error(error)
      setError('Không thể mở phiên.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = async (sessionId) => {
    try {
      setLoading(true)
      setError('')

      await closeSession(sessionId)

      setSessions((prev) =>
        prev.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                status: 'CLOSED',
              }
            : session
        )
      )
    } catch (error) {
      console.error(error)
      setError('Không thể đóng phiên.')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (sessionId) => {
    const confirmed = window.confirm(
      'Xóa phiên điểm danh này?'
    )

    if (!confirmed) return

    try {
      setLoading(true)
      setError('')

      await deleteSession(sessionId)

      setSessions((prev) =>
        prev.filter((session) => session.id !== sessionId)
      )
    } catch (error) {
      console.error(error)
      setError('Không thể xóa phiên.')
    } finally {
      setLoading(false)
    }
  }

  const getStatusClassName = (status) => {
    if (status === 'ACTIVE') {
      return 'bg-green-100 text-green-700'
    }

    if (status === 'CLOSED') {
      return 'bg-gray-100 text-gray-700'
    }

    if (status === 'EXPIRED') {
      return 'bg-red-100 text-red-700'
    }

    return 'bg-yellow-100 text-yellow-700'
  }

  useInitialLoad(() => Promise.all([fetchSessions(), fetchClasses()]))

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Phiên điểm danh
        </h1>

        <p className='text-gray-500'>
          Tạo phiên cho từng lớp, mở khi bắt đầu và đóng khi kết thúc.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-5xl'>
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className='bg-white rounded-xl shadow-md p-6 max-w-5xl space-y-4'
      >
        <h2 className='text-2xl font-semibold'>
          Tạo phiên mới
        </h2>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Tên phiên
            </label>

            <input
              name='sessionName'
              value={form.sessionName}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Buổi học tuần 5'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Lớp học
            </label>

            <select
              name='classId'
              value={form.classId}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={classLoading}
            >
              <option value=''>Chọn lớp</option>
              {classes.map((classItem) => (
                <option key={classItem.id} value={classItem.id}>
                  {classItem.id} - {classItem.name || classItem.className || 'Lớp chưa đặt tên'}
                </option>
              ))}
            </select>
          </div>

        </div>

        <button
          type='submit'
          disabled={loading}
          className='bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400'
        >
          {loading ? 'Đang tạo…' : 'Tạo phiên'}
        </button>
      </form>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-4'>
          <div>
            <h2 className='text-2xl font-semibold'>
              Danh sách phiên
            </h2>

            <p className='text-gray-500'>
              {filteredSessions.length} phiên
            </p>
          </div>

          <div className='grid grid-cols-1 lg:grid-cols-3 gap-3'>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className='border rounded-lg px-3 py-2'
              placeholder='Tìm phiên hoặc lớp'
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className='border rounded-lg px-3 py-2'
            >
              <option value='all'>Tất cả trạng thái</option>
              <option value='DRAFT'>Bản nháp</option>
              <option value='ACTIVE'>Đang mở</option>
              <option value='CLOSED'>Đã đóng</option>
              <option value='EXPIRED'>Hết hạn</option>
            </select>

            <button
              onClick={fetchSessions}
              disabled={loading}
              className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
            >
              Tải lại
            </button>
          </div>
        </div>

        {loading && (
          <p className='text-gray-500'>
            Đang tải phiên…
          </p>
        )}

        {!loading && filteredSessions.length === 0 && (
          <p className='text-gray-500'>
            Chưa có phiên phù hợp.
          </p>
        )}

        {filteredSessions.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
                  <th className='text-left p-3 border-b'>
                    Phiên
                  </th>

                  <th className='text-left p-3 border-b'>
                    Mã lớp
                  </th>

                  <th className='text-left p-3 border-b'>
                    Trạng thái
                  </th>

                  <th className='text-left p-3 border-b'>
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredSessions.map((session) => (
                  <tr key={session.id}>
                    <td className='p-3 border-b'>
                      <div>
                        <p className='font-semibold'>
                          {session.sessionName}
                        </p>

                        <p className='text-sm text-gray-500'>
                          ID: {session.id}
                        </p>
                      </div>
                    </td>

                    <td className='p-3 border-b'>
                      {session.classId}
                    </td>

                    <td className='p-3 border-b'>
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusClassName(
                          session.status
                        )}`}
                      >
                        {{ DRAFT: 'Bản nháp', ACTIVE: 'Đang mở', CLOSED: 'Đã đóng', EXPIRED: 'Hết hạn' }[session.status] || session.status}
                      </span>
                    </td>

                    <td className='p-3 border-b'>
                      <div className='flex flex-wrap gap-2'>
                        {session.status !== 'ACTIVE' &&
                          session.status !== 'CLOSED' && (
                            <button
                              onClick={() => handleStart(session.id)}
                              className='bg-green-500 text-white px-3 py-1 rounded-lg hover:bg-green-600'
                            >
                              Mở phiên
                            </button>
                          )}

                        {session.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleClose(session.id)}
                            className='bg-yellow-500 text-white px-3 py-1 rounded-lg hover:bg-yellow-600'
                          >
                            Đóng phiên
                          </button>
                        )}

                        <button
                          disabled={session.status !== 'DRAFT'}
                          onClick={() => handleDelete(session.id)}
                          className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default SessionsPage