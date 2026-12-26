import useInitialLoad from '../utils/useInitialLoad'
import { useMemo, useState } from 'react'
import {
  addStudentToClass,
  createClass,
  deleteClass,
  getClassDetail,
  getClasses,
  removeStudentFromClass,
  updateClass,
} from '../api/classApi'
import { getStudents } from '../api/studentApi'

function ClassesPage() {
  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(false)
  const [studentLoading, setStudentLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedClassId, setExpandedClassId] = useState('')
  const [selectedStudentByClass, setSelectedStudentByClass] = useState({})
  const [form, setForm] = useState({
    id: '',
    classId: '',
    name: '',
    description: '',
  })

  const isEditing = Boolean(form.id)

  const fetchStudents = async () => {
    try {
      setStudentLoading(true)
      const data = await getStudents()
      setStudents(data.students || data || [])
    } catch (fetchError) {
      console.error(fetchError)
      setError('Không tải được sinh viên.')
    } finally {
      setStudentLoading(false)
    }
  }

  const fetchClasses = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getClasses()
      const classList = Array.isArray(data) ? data : []
      const detailedClasses = await Promise.all(
        classList.map(async (classItem) => {
          try {
            return await getClassDetail(classItem.id)
          } catch (detailError) {
            console.error(detailError)
            return {
              ...classItem,
              students: classItem.students || [],
            }
          }
        })
      )

      setClasses(detailedClasses)
    } catch (fetchError) {
      console.error(fetchError)
      setError('Không tải được lớp học.')
    } finally {
      setLoading(false)
    }
  }

  const refreshAll = async () => {
    await Promise.all([fetchClasses(), fetchStudents()])
  }

  useInitialLoad(refreshAll)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!form.name.trim()) {
      setError('Nhập tên lớp học.')
      return
    }

    if (!isEditing && !form.classId.trim()) {
      setError('Nhập mã lớp học.')
      return
    }

    try {
      setLoading(true)
      setError('')

      if (isEditing) {
        await updateClass(form.id, {
          name: form.name,
          description: form.description,
        })
      } else {
        await createClass({
          classId: form.classId,
          name: form.name,
          description: form.description,
        })
      }

      setForm({
        id: '',
        classId: '',
        name: '',
        description: '',
      })
      setExpandedClassId('')
      await fetchClasses()
    } catch (submitError) {
      console.error(submitError)
      const backendMessage = submitError.response?.data?.detail
      setError(
        backendMessage
          ? `Không lưu được lớp học: ${backendMessage}`
          : 'Không lưu được lớp học.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (classItem) => {
    setForm({
      id: classItem.id,
      classId: classItem.id,
      name: classItem.name || '',
      description: classItem.description || '',
    })
    setExpandedClassId(classItem.id)
  }

  const handleDelete = async (classId) => {
    const confirmed = window.confirm('Xóa lớp học này?')
    if (!confirmed) return

    try {
      setLoading(true)
      setError('')
      await deleteClass(classId)
      setClasses((prev) => prev.filter((classItem) => classItem.id !== classId))
      if (form.id === classId) {
        setForm({ id: '', classId: '', name: '', description: '' })
      }
    } catch (deleteError) {
      console.error(deleteError)
      const backendMessage = deleteError.response?.data?.detail
      setError(
        backendMessage
          ? `Không xóa được lớp học: ${backendMessage}`
          : 'Không xóa được lớp học.'
      )
    } finally {
      setLoading(false)
    }
  }

  const toggleExpand = (classId) => {
    setExpandedClassId((prev) => (prev === classId ? '' : classId))
  }

  const handleStudentSelect = (classId, studentId) => {
    setSelectedStudentByClass((prev) => ({
      ...prev,
      [classId]: studentId,
    }))
  }

  const handleAddStudent = async (classId) => {
    const studentId = selectedStudentByClass[classId]
    if (!studentId) {
      setError('Hãy chọn một sinh viên.')
      return
    }

    try {
      setLoading(true)
      setError('')
      await addStudentToClass(classId, studentId)
      await fetchClasses()
      setSelectedStudentByClass((prev) => ({
        ...prev,
        [classId]: '',
      }))
    } catch (addError) {
      console.error(addError)
      const backendMessage = addError.response?.data?.detail
      setError(
        backendMessage
          ? `Không thể thêm sinh viên vào lớp: ${backendMessage}`
          : 'Không thể thêm sinh viên vào lớp.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveStudent = async (classId, studentId) => {
    try {
      setLoading(true)
      setError('')
      await removeStudentFromClass(classId, studentId)
      await fetchClasses()
    } catch (removeError) {
      console.error(removeError)
      const backendMessage = removeError.response?.data?.detail
      setError(
        backendMessage
          ? `Không thể xóa sinh viên khỏi lớp: ${backendMessage}`
          : 'Không thể xóa sinh viên khỏi lớp.'
      )
    } finally {
      setLoading(false)
    }
  }

  const studentMap = useMemo(() => {
    const map = new Map()
    students.forEach((student) => {
      map.set(student.id || student.studentId, student)
    })
    return map
  }, [students])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          Lớp học
        </h1>

        <p className='text-gray-500'>
          Quản lý thông tin lớp học và danh sách sinh viên.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-6xl'>
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className='bg-white rounded-xl shadow-md p-6 max-w-6xl space-y-4'
      >
        <div className='flex items-center justify-between gap-4'>
          <h2 className='text-2xl font-semibold'>
            {isEditing ? 'Sửa lớp học' : 'Thêm lớp học'}
          </h2>

          {isEditing && (
            <button
              type='button'
              onClick={() => setForm({ id: '', classId: '', name: '', description: '' })}
              className='text-sm text-gray-600 hover:text-gray-900'
            >
              Hủy
            </button>
          )}
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div>
            <label className='block font-semibold mb-2'>
              Mã lớp
            </label>

            <input
              name='classId'
              value={form.classId}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='AI-01'
              disabled={isEditing}
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Tên lớp
            </label>

            <input
              name='name'
              value={form.name}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Kỹ thuật hệ thống AI'
            />
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Mô tả
            </label>

            <input
              name='description'
              value={form.description}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
              placeholder='Mô tả học phần'
            />
          </div>
        </div>

        <button
          type='submit'
          disabled={loading}
          className='bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400'
        >
          {loading ? 'Đang lưu…' : isEditing ? 'Cập nhật lớp' : 'Tạo lớp'}
        </button>
      </form>

      <div className='bg-white rounded-xl shadow-md p-6'>
        <div className='flex items-center justify-between mb-4'>
          <div>
            <h2 className='text-2xl font-semibold'>
              Danh sách lớp
            </h2>

            <p className='text-gray-500'>
              {classes.length} lớp học
            </p>
          </div>

          <div className='flex gap-2'>
            <button
              onClick={refreshAll}
              disabled={loading || studentLoading}
              className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
            >
              Tải lại
            </button>
          </div>
        </div>

        {loading && (
          <p className='text-gray-500'>Đang tải lớp học…</p>
        )}

        {!loading && classes.length === 0 && (
          <p className='text-gray-500'>Chưa có lớp học.</p>
        )}

        <div className='grid grid-cols-1 xl:grid-cols-2 gap-4'>
          {classes.map((classItem) => {
            const classStudents = classItem.students || []
            const availableStudents = students.filter((student) => {
              const studentId = student.id || student.studentId
              return studentId && !classStudents.some((member) => (member.id || member.studentId) === studentId)
            })

            return (
              <div key={classItem.id} className='border rounded-xl p-4 space-y-4'>
                <div className='flex items-start justify-between gap-4'>
                  <div>
                    <h3 className='text-xl font-semibold'>{classItem.name}</h3>
                    <p className='text-sm text-gray-500'>ID: {classItem.id}</p>
                    {classItem.description && (
                      <p className='text-sm text-gray-600 mt-1'>{classItem.description}</p>
                    )}
                  </div>

                  <div className='flex flex-wrap gap-2'>
                    <button
                      type='button'
                      onClick={() => toggleExpand(classItem.id)}
                      className='bg-blue-500 text-white px-3 py-1 rounded-lg hover:bg-blue-600'
                    >
                      {expandedClassId === classItem.id ? 'Thu gọn' : 'Xem sinh viên'}
                    </button>

                    <button
                      type='button'
                      onClick={() => handleEdit(classItem)}
                      className='bg-yellow-500 text-white px-3 py-1 rounded-lg hover:bg-yellow-600'
                    >
                      Sửa
                    </button>

                    <button
                      type='button'
                      onClick={() => handleDelete(classItem.id)}
                      className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                    >
                      Xóa
                    </button>
                  </div>
                </div>

                <div className='text-sm text-gray-500'>
                  {classStudents.length} sinh viên
                </div>

                {expandedClassId === classItem.id && (
                  <div className='space-y-4'>
                    <div className='flex gap-2 items-end'>
                      <div className='flex-1'>
                        <label className='block font-semibold mb-2'>
                          Thêm sinh viên
                        </label>

                        <select
                          value={selectedStudentByClass[classItem.id] || ''}
                          onChange={(event) => handleStudentSelect(classItem.id, event.target.value)}
                          className='w-full border rounded-lg px-3 py-2'
                          disabled={studentLoading}
                        >
                          <option value=''>Chọn sinh viên</option>
                          {availableStudents.map((student) => {
                            const studentId = student.id || student.studentId
                            return (
                              <option key={studentId} value={studentId}>
                                {student.studentCode || student.student_code} - {student.fullName || student.full_name}
                              </option>
                            )
                          })}
                        </select>
                      </div>

                      <button
                        type='button'
                        onClick={() => handleAddStudent(classItem.id)}
                        disabled={loading || studentLoading}
                        className='bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400'
                      >
                        Thêm
                      </button>
                    </div>

                    {classStudents.length === 0 ? (
                      <p className='text-gray-500'>Lớp chưa có sinh viên.</p>
                    ) : (
                      <div className='overflow-x-auto'>
                        <table className='w-full border-collapse'>
                          <thead>
                            <tr className='bg-gray-100'>
                              <th className='text-left p-3 border-b'>Sinh viên</th>
                              <th className='text-left p-3 border-b'>Mã sinh viên</th>
                              <th className='text-left p-3 border-b'>Thao tác</th>
                            </tr>
                          </thead>
                          <tbody>
                            {classStudents.map((student) => {
                              const studentId = student.id || student.studentId
                              const fullStudent = studentMap.get(studentId) || student
                              return (
                                <tr key={studentId}>
                                  <td className='p-3 border-b'>
                                    {fullStudent.fullName || fullStudent.full_name || fullStudent.name || '-'}
                                  </td>
                                  <td className='p-3 border-b'>
                                    {fullStudent.studentCode || fullStudent.student_code || studentId}
                                  </td>
                                  <td className='p-3 border-b'>
                                    <button
                                      type='button'
                                      onClick={() => handleRemoveStudent(classItem.id, studentId)}
                                      className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                                    >
                                      Bỏ khỏi lớp
                                    </button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default ClassesPage
