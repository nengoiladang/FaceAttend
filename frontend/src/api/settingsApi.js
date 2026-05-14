/*
import api from './axios'

export const getSettings = async () => {
  const response = await api.get('/settings')
  return response.data
}

export const updateSettings = async (settings) => {
  const response = await api.put('/settings', settings)
  return response.data
}
*/

let settings = {
  confidenceThreshold: 0.75,
  autoCaptureInterval: 3000,
  duplicatePrevention: true,
  recognitionCooldown: 30,
  saveUnknownFaces: true,
  saveAttendanceSnapshots: true,
  maxFacesPerFrame: 1,
}

export const getSettings = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300))
  return settings
}

export const updateSettings = async (newSettings) => {
  await new Promise((resolve) => setTimeout(resolve, 300))
  settings = newSettings

  return {
    success: true,
    settings,
  }
}
