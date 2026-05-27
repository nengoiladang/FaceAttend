import api from './axios'

export const getStudents = async () => {
  const response = await api.get('/students')
  // backend returns { data: [...], total, page, limit }
  return response.data.data || response.data
}

export const createStudent = async (studentData) => {
  const payload = {
    studentCode: studentData.studentCode || studentData.studentId,
    fullName: studentData.fullName,
    email: studentData.email || null,
    password: studentData.password || null,
    classIds: Array.isArray(studentData.classIds)
      ? studentData.classIds
      : studentData.classId
        ? [studentData.classId]
        : [],
  }

  const response = await api.post('/students', payload)
  return response.data
}

export const registerStudentFace = async (studentId, faceFile) => {
  const formData = new FormData()
  formData.append('file', faceFile)

  const response = await api.post(
    `/students/${studentId}/register-face`,
    formData
  )

  return response.data
}

export const updateStudent = async (studentId, studentData) => {
  const payload = {
    studentCode: studentData.studentCode || studentData.studentId,
    fullName: studentData.fullName,
    email: studentData.email || null,
    classIds: Array.isArray(studentData.classIds)
      ? studentData.classIds
      : studentData.classId
        ? [studentData.classId]
        : undefined,
  }

  const response = await api.put(`/students/${studentId}`, payload)
  return response.data
}

export const deleteStudent = async (studentId) => {
  const response = await api.delete(`/students/${studentId}`)
  return response.data
}