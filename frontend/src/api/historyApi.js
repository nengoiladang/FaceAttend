import { allPages } from './axios'

export const getAttendanceHistory = async (filters = {}) => ({
  data: await allPages('/attendance/history', filters),
})
