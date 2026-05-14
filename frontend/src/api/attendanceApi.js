import api from './axios'

export const recognizeFace = async ({
  image,
  classId,
  sessionId,
}) => {
  const response = await api.post(
    '/attendance/recognize',
    {
      image,
      classId,
      sessionId,
    }
  )

  return response.data
}