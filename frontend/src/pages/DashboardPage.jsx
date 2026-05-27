import { useEffect, useMemo, useState } from 'react'
import { getDashboardStats } from '../api/dashboardApi'

function DashboardPage() {
  const [classes, setClasses] = useState([])
  const [attendanceRecords, setAttendanceRecords] = useState([])
  const [classId, setClassId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedClassLabel = useMemo(() => {
    const classItem = classes.find((item) => item.id === classId)
    return classItem ? `${classItem.id} - ${classItem.name}` : 'All classes'
  }, [classes, classId])

  const fetchDashboard = async (nextClassId = classId) => {
    try {
      setLoading(true)
      setError('')

      const data = await getDashboardStats({ classId: nextClassId || undefined })

      setClasses(data.classes || [])
      setAttendanceRecords(data.attendanceRecords || [])

      if (!nextClassId && data.classes?.length > 0) {
        setClassId(data.classes[0].id)
      }
    } catch (fetchError) {
      console.error(fetchError)
      setError('Cannot load student dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard('')
  }, [])

  const handleClassChange = (event) => {
    const nextClassId = event.target.value
    setClassId(nextClassId)
    fetchDashboard(nextClassId)
  }

  const formatTime = (ts) => {
    if (!ts) return '-'
    try {
      const date = new Date(ts)
      if (Number.isNaN(date.getTime())) return ts
      return date.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    } catch {
      return ts
    }
  }

  return (
    <div className='space-y-6'>
      <div className='rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-700 text-white p-8 shadow-xl'>
        <h1 className='text-4xl font-bold mb-3'>
        Dashboard
        </h1>

      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      <div className='bg-white rounded-xl shadow-md p-6 max-w-4xl'>
        <div className='flex flex-col gap-3 md:flex-row md:items-end md:justify-between'>
          <div className='min-w-[260px]'>
            <label className='block font-semibold mb-2'>
              Class ID
            </label>

            <select
              value={classId}
              onChange={handleClassChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={loading || classes.length === 0}
            >
              <option value=''>All classes</option>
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
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Selected Class
          </p>

          <h2 className='text-2xl font-bold text-blue-600'>
            {selectedClassLabel}
          </h2>
        </div>

        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Sessions You Attended
          </p>

          <h2 className='text-4xl font-bold text-green-600'>
            {attendanceRecords.length}
          </h2>
        </div>
      </div>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <h2 className='text-2xl font-semibold mb-4'>
          Attendance Records
        </h2>

        {loading && (
          <p className='text-gray-500'>
            Loading attendance records...
          </p>
        )}

        {!loading && attendanceRecords.length === 0 && (
          <p className='text-gray-500'>
            No attendance records found for the selected class.
          </p>
        )}

        {attendanceRecords.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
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
                        {item.status || 'PRESENT'}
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
