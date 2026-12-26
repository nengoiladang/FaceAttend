import useInitialLoad from '../utils/useInitialLoad'
import { asUTC } from '../utils/recognition'
import { useMemo, useState } from 'react'
import { getDashboardStats } from '../api/dashboardApi'

function DashboardPage() {
  const [classes, setClasses] = useState([])
  const [attendanceRecords, setAttendanceRecords] = useState([])
  const [classId, setClassId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedClassLabel = useMemo(() => {
    const classItem = classes.find((item) => item.id === classId)
    return classItem ? `${classItem.id} - ${classItem.name}` : 'Tất cả lớp'
  }, [classes, classId])

  const fetchDashboard = async (nextClassId = classId) => {
    try {
      setLoading(true)
      setError('')

      const data = await getDashboardStats({ classId: nextClassId || undefined })

      setClasses(data.classes || [])
      setAttendanceRecords(data.attendanceRecords || [])
    } catch (fetchError) {
      console.error(fetchError)
      setError('Không tải được dữ liệu điểm danh.')
    } finally {
      setLoading(false)
    }
  }

  useInitialLoad(() => fetchDashboard(''))

  const handleClassChange = (event) => {
    const nextClassId = event.target.value
    setClassId(nextClassId)
    fetchDashboard(nextClassId)
  }

  const formatTime = (ts) => {
    if (!ts) return '-'
    try {
      const date = asUTC(ts)
      if (Number.isNaN(date.getTime())) return ts
      return date.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Asia/Ho_Chi_Minh',
      })
    } catch {
      return ts
    }
  }

  return (
    <div className='space-y-6'>
      <header><h1>Tổng quan</h1><p className="muted">Theo dõi các buổi học bạn đã điểm danh.</p></header>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      <div className='bg-white rounded-xl shadow-md p-6 max-w-4xl'>
        <div className='flex flex-col gap-3 md:flex-row md:items-end md:justify-between'>
          <div className='min-w-[260px]'>
            <label className='block font-semibold mb-2'>
              Mã lớp
            </label>

            <select
              value={classId}
              onChange={handleClassChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={loading || classes.length === 0}
            >
              <option value=''>Tất cả lớp</option>
              {classes.map((classItem) => (
                <option key={classItem.id} value={classItem.id}>
                  {classItem.id} - {classItem.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => fetchDashboard(classId)}
            disabled={loading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            {loading ? 'Đang tải…' : 'Tải lại'}
          </button>
        </div>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Lớp đã chọn
          </p>

          <h2 className='text-2xl font-bold text-blue-600'>
            {selectedClassLabel}
          </h2>
        </div>

        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Số lượt có mặt
          </p>

          <h2 className='text-4xl font-bold text-green-600'>
            {attendanceRecords.filter(r => r.status === 'PRESENT').length}
          </h2>
        </div>
      </div>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <h2 className='text-2xl font-semibold mb-4'>
          Chi tiết điểm danh
        </h2>

        {loading && (
          <p className='text-gray-500'>
            Đang tải bản ghi…
          </p>
        )}

        {!loading && attendanceRecords.length === 0 && (
          <p className='text-gray-500'>
            Chưa có bản ghi cho lớp đã chọn.
          </p>
        )}

        {attendanceRecords.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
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
                {attendanceRecords.map((item, index) => (
                  <tr key={item.id || index}>
                    <td className='p-3 border-b'>
                      {formatTime(item.time || item.recognized_at || item.created_at)}
                    </td>

                    <td className='p-3 border-b'>
                      {item.class_id || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.sessionName || item.session_id || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.student_code || item.student_id || item.student?.studentCode || item.student?.studentId || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.student_name || item.student?.fullName || item.student?.full_name || item.student?.name || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      <span className='bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-semibold'>
                        {item.status === 'PRESENT' ? 'Có mặt' : item.status}
                      </span>
                    </td>

                    <td className='p-3 border-b'>
                      {typeof item.confidence === 'number'
                        ? `${Math.round(item.confidence * 100)}%`
                        : '-'}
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

export default DashboardPage
