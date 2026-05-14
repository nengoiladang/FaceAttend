import { useEffect, useState } from 'react'
import { getDashboardStats } from '../api/dashboardApi'

function DashboardPage() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalAttendance: 0,
    absentCount: 0,
    attendanceRate: 0,
    recentRecords: [],
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchStats = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getDashboardStats()

      setStats({
        totalStudents: data.totalStudents || 0,
        totalAttendance: data.totalAttendance || 0,
        absentCount: data.absentCount || 0,
        attendanceRate: data.attendanceRate || 0,
        recentRecords: data.recentRecords || [],
      })
    } catch (error) {
      console.error(error)
      setError('Cannot load dashboard statistics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Dashboard
        </h1>

        <p className='text-gray-500'>
          Overview of the face attendance system.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      <div className='flex justify-end'>
        <button
          onClick={fetchStats}
          disabled={loading}
          className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-4 gap-6'>
        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Total Students
          </p>

          <h2 className='text-4xl font-bold text-blue-600'>
            {stats.totalStudents}
          </h2>
        </div>

        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Total Attendance
          </p>

          <h2 className='text-4xl font-bold text-green-600'>
            {stats.totalAttendance}
          </h2>
        </div>

        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Absent / Missing
          </p>

          <h2 className='text-4xl font-bold text-red-600'>
            {stats.absentCount}
          </h2>
        </div>

        <div className='bg-white rounded-xl shadow-md p-6'>
          <p className='text-gray-500 mb-2'>
            Attendance Rate
          </p>

          <h2 className='text-4xl font-bold text-purple-600'>
            {stats.attendanceRate}%
          </h2>
        </div>
      </div>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <h2 className='text-2xl font-semibold mb-4'>
          Recent Attendance Records
        </h2>

        {loading && (
          <p className='text-gray-500'>
            Loading recent records...
          </p>
        )}

        {!loading && stats.recentRecords.length === 0 && (
          <p className='text-gray-500'>
            No recent attendance records found.
          </p>
        )}

        {stats.recentRecords.length > 0 && (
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
                {stats.recentRecords.map((item, index) => (
                  <tr key={item.id || index}>
                    <td className='p-3 border-b'>
                      {item.time || item.createdAt || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.classId || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.studentId || item.student?.studentId || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {item.fullName || item.student?.fullName || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      <span
                        className={
                          item.status === 'PRESENT'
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