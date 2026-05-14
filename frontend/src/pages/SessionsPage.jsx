import { useEffect, useMemo, useState } from 'react'
import {
  getSessions,
  createSession,
  startSession,
  closeSession,
  deleteSession,
} from '../api/sessionApi'

function SessionsPage() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [keyword, setKeyword] = useState('')

  const [form, setForm] = useState({
    sessionName: '',
    classId: '',
    startTime: '',
    endTime: '',
  })

  const fetchSessions = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getSessions()

      setSessions(data.sessions || data || [])
    } catch (error) {
      console.error(error)
      setError('Cannot load attendance sessions.')
    } finally {
      setLoading(false)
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
      setError('Please fill session name and class ID.')
      return
    }

    try {
      setLoading(true)
      setError('')

      await createSession({
        sessionName: form.sessionName,
        classId: form.classId,
        startTime: form.startTime,
        endTime: form.endTime,
      })

      setForm({
        sessionName: '',
        classId: '',
        startTime: '',
        endTime: '',
      })

      await fetchSessions()
    } catch (error) {
      console.error(error)
      setError('Cannot create attendance session.')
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
      setError('Cannot start session.')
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
      setError('Cannot close session.')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (sessionId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this session?'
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
      setError('Cannot delete session.')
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

  useEffect(() => {
    fetchSessions()
  }, [])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Attendance Sessions
        </h1>

        <p className='text-gray-500'>
          Create, start and close attendance sessions for classes.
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
          Create New Session
        </h2>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Session Name
            </label>

            <input
              name='sessionName'
              value={form.sessionName}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: Week 5 Attendance'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Class ID
            </label>

            <input
              name='classId'
              value={form.classId}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: AI-01'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Start Time
            </label>

            <input
              name='startTime'
              type='datetime-local'
              value={form.startTime}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              End Time
            </label>

            <input
              name='endTime'
              type='datetime-local'
              value={form.endTime}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
            />
          </div>
        </div>

        <button
          type='submit'
          disabled={loading}
          className='bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400'
        >
          {loading ? 'Creating...' : 'Create Session'}
        </button>
      </form>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-4'>
          <div>
            <h2 className='text-2xl font-semibold'>
              Session List
            </h2>

            <p className='text-gray-500'>
              Total: {filteredSessions.length} sessions
            </p>
          </div>

          <div className='grid grid-cols-1 md:grid-cols-3 gap-3'>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className='border rounded-lg px-3 py-2'
              placeholder='Search session or class'
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className='border rounded-lg px-3 py-2'
            >
              <option value='all'>All status</option>
              <option value='DRAFT'>DRAFT</option>
              <option value='ACTIVE'>ACTIVE</option>
              <option value='CLOSED'>CLOSED</option>
              <option value='EXPIRED'>EXPIRED</option>
            </select>

            <button
              onClick={fetchSessions}
              disabled={loading}
              className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
            >
              Refresh
            </button>
          </div>
        </div>

        {loading && (
          <p className='text-gray-500'>
            Loading sessions...
          </p>
        )}

        {!loading && filteredSessions.length === 0 && (
          <p className='text-gray-500'>
            No sessions found.
          </p>
        )}

        {filteredSessions.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
                  <th className='text-left p-3 border-b'>
                    Session
                  </th>

                  <th className='text-left p-3 border-b'>
                    Class ID
                  </th>

                  <th className='text-left p-3 border-b'>
                    Start Time
                  </th>

                  <th className='text-left p-3 border-b'>
                    End Time
                  </th>

                  <th className='text-left p-3 border-b'>
                    Status
                  </th>

                  <th className='text-left p-3 border-b'>
                    Action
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
                      {session.startTime || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      {session.endTime || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusClassName(
                          session.status
                        )}`}
                      >
                        {session.status || 'DRAFT'}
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
                              Start
                            </button>
                          )}

                        {session.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleClose(session.id)}
                            className='bg-yellow-500 text-white px-3 py-1 rounded-lg hover:bg-yellow-600'
                          >
                            Close
                          </button>
                        )}

                        <button
                          onClick={() => handleDelete(session.id)}
                          className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                        >
                          Delete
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