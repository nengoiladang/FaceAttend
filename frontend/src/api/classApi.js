import api from './axios'

const normalizeClass = (classItem) => ({
  ...classItem,
  name: classItem.name || classItem.className,
  teacherId: classItem.teacherId || classItem.teacher_id,
  students: classItem.students || [],
})

export const getClasses = async () => {
  const response = await api.get('/classes')
  const data = response.data
  const classes = Array.isArray(data) ? data : data.classes || data.data || []
  return classes.map(normalizeClass)
}

export const getClassDetail = async (classId) => {
  const response = await api.get(`/classes/${classId}`)
  return normalizeClass(response.data)
}

export const createClass = async (classData) => {
  const response = await api.post('/classes', {
    classId: classData.classId || null,
    name: classData.name,
    description: classData.description || null,
    teacherId: classData.teacherId || null,
  })
  return normalizeClass(response.data)
}

export const updateClass = async (classId, classData) => {
  const response = await api.put(`/classes/${classId}`, {
    name: classData.name,
    description: classData.description || null,
    teacherId: classData.teacherId || null,
  })
  return normalizeClass(response.data)
}

export const deleteClass = async (classId) => {
  const response = await api.delete(`/classes/${classId}`)
  return response.data
}

export const addStudentToClass = async (classId, studentId) => {
  const response = await api.post(`/classes/${classId}/students`, {
    studentId,
  })
  return normalizeClass(response.data)
}

export const removeStudentFromClass = async (classId, studentId) => {
  const response = await api.delete(`/classes/${classId}/students/${studentId}`)
  return response.data
}