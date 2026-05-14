import { useEffect, useState } from 'react'
import { getAttendanceHistory } from '../api/historyApi'

function HistoryPage() {
  const [history, setHistory] = useState([])
  const [classId, setClassId] = useState('')
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchHistory = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getAttendanceHistory({
        classId,
        date,
      })

      setHistory(data.history || data || [])
    } catch (error) {
      console.error(error)
      setError('Cannot load attendance history.')
    } finally {
      setLoading(false)
    }
  }

  const clearFilters = () => {
    setClassId('')
    setDate('')
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Attendance History
        </h1>

        <p className='text-gray-500'>
          View and filter attendance records by class and date.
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

            <input
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: AI-01'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Date
            </label>

            <input
              type='date'
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className='w-full border rounded-lg px-3 py-2'
            />
          </div>

          <div className='flex items-end gap-3'>
            <button
              onClick={fetchHistory}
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
            onClick={fetchHistory}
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
                {history.map((item, index) => (
                  <tr key={item.id || index}>
                    <td className='p-3 border-b'>
                      {item.date || '-'}
                    </td>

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

export default HistoryPage