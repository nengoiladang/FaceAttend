import { useEffect, useState } from 'react'
import {
  getStudents,
  createStudent,
  deleteStudent,
  registerStudentFace,
} from '../api/studentApi'
import { getClasses } from '../api/classApi'

function StudentsPage() {
  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(false)
  const [classLoading, setClassLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    studentId: '',
    fullName: '',
    classId: '',
    email: '',
    password: '',
    faceImage: '',
    faceFile: null,
  })

  const fetchStudents = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getStudents()

      setStudents(data.students || data || [])
    } catch (error) {
      console.error(error)
      setError('Cannot load students from backend.')
    } finally {
      setLoading(false)
    }
  }

  const fetchClasses = async () => {
    try {
      setClassLoading(true)

      const data = await getClasses()
      setClasses(data || [])

      setForm((prev) => {
        if (prev.classId || data.length === 0) return prev

        return {
          ...prev,
          classId: data[0].id,
        }
      })
    } catch (error) {
      console.error(error)
      setError('Cannot load classes.')
    } finally {
      setClassLoading(false)
    }
  }

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleImageChange = (event) => {
    const file = event.target.files[0]

    if (!file) return

    const reader = new FileReader()

    reader.onloadend = () => {
      setForm((prev) => ({
        ...prev,
        faceImage: reader.result,
        faceFile: file,
      }))
    }

    reader.readAsDataURL(file)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!form.studentId || !form.fullName || !form.classId) {
      setError('Please fill student ID, full name and class ID.')
      return
    }

    if (!form.password) {
      setError('Please fill password for the student.')
      return
    }

    try {
      setLoading(true)
      setError('')

      const createdStudent = await createStudent(form)

      const createdStudentId = createdStudent?.id || createdStudent?.studentId

      if (createdStudentId && form.faceFile) {
        await registerStudentFace(createdStudentId, form.faceFile)
      }

      setForm({
        studentId: '',
        fullName: '',
        classId: '',
        email: '',
        password: '',
        faceImage: '',
        faceFile: null,
      })

      await fetchStudents()
    } catch (error) {
      console.error(error)
      const backendMessage = error.response?.data?.detail
      setError(
        backendMessage
          ? `Cannot create student: ${backendMessage}`
          : 'Cannot create student.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (studentId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this student?'
    )

    if (!confirmed) return

    try {
      setLoading(true)
      setError('')

      await deleteStudent(studentId)

      setStudents((prev) =>
        prev.filter((student) => (student.id || student.studentId) !== studentId)
      )
    } catch (error) {
      console.error(error)
      const backendMessage = error.response?.data?.detail
      setError(
        backendMessage
          ? `Cannot delete student: ${backendMessage}`
          : 'Cannot delete student.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStudents()
    fetchClasses()
  }, [])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Student Management
        </h1>

        <p className='text-gray-500'>
          Add students and register face images for recognition.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-3xl'>
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className='bg-white rounded-xl shadow-md p-6 max-w-3xl space-y-4'
      >
        <h2 className='text-2xl font-semibold'>
          Add New Student
        </h2>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Student ID
            </label>

            <input
              name='studentId'
              value={form.studentId}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: 22020301'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Full Name
            </label>

            <input
              name='fullName'
              value={form.fullName}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: Nguyen Van A'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Class ID
            </label>

            <select
              name='classId'
              value={form.classId}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              disabled={classLoading}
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
              Email
            </label>

            <input
              name='email'
              value={form.email}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: student@gmail.com'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Password
            </label>

            <input
              name='password'
              type='password'
              value={form.password}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Example: password123'
            />
          </div>
        </div>

        <div>
          <label className='block font-semibold mb-2'>
            Face Image
          </label>

          <input
            type='file'
            accept='image/*'
            onChange={handleImageChange}
            className='w-full border rounded-lg px-3 py-2'
          />
        </div>

        {form.faceImage && (
          <div>
            <p className='font-semibold mb-2'>
              Preview
            </p>

            <img
              src={form.faceImage}
              alt='Face preview'
              className='w-40 h-40 object-cover rounded-xl border'
            />
          </div>
        )}

        <button
          type='submit'
          disabled={loading}
          className='bg-blue-500 text-white px-5 py-2 rounded-lg hover:bg-blue-600 disabled:bg-gray-400'
        >
          {loading ? 'Saving...' : 'Add Student'}
        </button>
      </form>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex items-center justify-between mb-4'>
          <h2 className='text-2xl font-semibold'>
            Student List
          </h2>

          <button
            onClick={fetchStudents}
            disabled={loading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            Refresh
          </button>
        </div>

        {loading && (
          <p className='text-gray-500'>
            Loading...
          </p>
        )}

        {!loading && students.length === 0 && (
          <p className='text-gray-500'>
            No students found.
          </p>
        )}

        {students.length > 0 && (
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse'>
              <thead>
                <tr className='bg-gray-100'>
                  <th className='text-left p-3 border-b'>
                    Student ID
                  </th>
                  <th className='text-left p-3 border-b'>
                    Full Name
                  </th>
                  <th className='text-left p-3 border-b'>
                    Class ID
                  </th>
                  <th className='text-left p-3 border-b'>
                    Email
                  </th>
                  <th className='text-left p-3 border-b'>
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {students.map((student) => (
                  <tr key={student.id || student.studentId}>
                    <td className='p-3 border-b'>
                      {student.studentCode || student.student_code || student.studentId}
                    </td>

                    <td className='p-3 border-b'>
                      {student.fullName}
                    </td>

                    <td className='p-3 border-b'>
                      {student.classId}
                    </td>

                    <td className='p-3 border-b'>
                      {student.email || '-'}
                    </td>

                    <td className='p-3 border-b'>
                      <button
                        onClick={() =>
                          handleDelete(student.id || student.studentId)
                        }
                        className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                      >
                        Delete
                      </button>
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

export default StudentsPage