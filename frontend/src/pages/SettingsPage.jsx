import { useEffect, useState } from 'react'
import {
  getSettings,
  updateSettings,
} from '../api/settingsApi'

function SettingsPage() {
  const [settings, setSettings] = useState({
    confidenceThreshold: 0.75,
    autoCaptureInterval: 3000,
    duplicatePrevention: true,
    recognitionCooldown: 30,
    saveUnknownFaces: true,
    saveAttendanceSnapshots: true,
    maxFacesPerFrame: 1,
  })

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const fetchSettings = async () => {
    try {
      setLoading(true)
      setError('')
      setSuccess('')

      const data = await getSettings()

      setSettings({
        confidenceThreshold:
          data.confidenceThreshold ?? 0.75,
        autoCaptureInterval:
          data.autoCaptureInterval ?? 3000,
        duplicatePrevention:
          data.duplicatePrevention ?? true,
        recognitionCooldown:
          data.recognitionCooldown ?? 30,
        saveUnknownFaces:
          data.saveUnknownFaces ?? true,
        saveAttendanceSnapshots:
          data.saveAttendanceSnapshots ?? true,
        maxFacesPerFrame:
          data.maxFacesPerFrame ?? 1,
      })
    } catch (error) {
      console.error(error)
      setError('Cannot load system settings.')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target

    setSettings((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox'
          ? checked
          : type === 'number' || type === 'range'
            ? Number(value)
            : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (
      settings.confidenceThreshold < 0 ||
      settings.confidenceThreshold > 1
    ) {
      setError('Confidence threshold must be between 0 and 1.')
      return
    }

    if (settings.autoCaptureInterval < 500) {
      setError('Auto capture interval must be at least 500ms.')
      return
    }

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      await updateSettings(settings)

      setSuccess('Settings saved successfully.')
    } catch (error) {
      console.error(error)
      setError('Cannot save system settings.')
    } finally {
      setSaving(false)
    }
  }

  const resetDefault = () => {
    setSettings({
      confidenceThreshold: 0.75,
      autoCaptureInterval: 3000,
      duplicatePrevention: true,
      recognitionCooldown: 30,
      saveUnknownFaces: true,
      saveAttendanceSnapshots: true,
      maxFacesPerFrame: 1,
    })
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-4xl font-bold mb-2'>
          System Settings
        </h1>

        <p className='text-gray-500'>
          Configure recognition behavior, attendance policy and storage options.
        </p>
      </div>

      {error && (
        <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
          {error}
        </div>
      )}

      {success && (
        <div className='bg-green-100 text-green-700 p-4 rounded-lg max-w-4xl'>
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className='bg-white rounded-xl shadow-md p-6 max-w-4xl space-y-6'
      >
        <div className='flex items-center justify-between'>
          <h2 className='text-2xl font-semibold'>
            Recognition Settings
          </h2>

          <button
            type='button'
            onClick={fetchSettings}
            disabled={loading}
            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
          >
            {loading ? 'Loading...' : 'Reload'}
          </button>
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
          <div>
            <label className='block font-semibold mb-2'>
              Confidence Threshold
            </label>

            <input
              name='confidenceThreshold'
              type='range'
              min='0'
              max='1'
              step='0.01'
              value={settings.confidenceThreshold}
              onChange={handleChange}
              className='w-full'
            />

            <div className='flex items-center justify-between mt-2 text-sm text-gray-600'>
              <span>0%</span>
              <span className='font-semibold text-blue-600'>
                {Math.round(settings.confidenceThreshold * 100)}%
              </span>
              <span>100%</span>
            </div>

            <p className='text-sm text-gray-500 mt-2'>
              Minimum confidence required to mark a face as recognized.
            </p>
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Auto Capture Interval milliseconds
            </label>

            <input
              name='autoCaptureInterval'
              type='number'
              min='500'
              step='500'
              value={settings.autoCaptureInterval}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
            />

            <p className='text-sm text-gray-500 mt-2'>
              Time between two automatic frame captures.
            </p>
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Recognition Cooldown seconds
            </label>

            <input
              name='recognitionCooldown'
              type='number'
              min='0'
              value={settings.recognitionCooldown}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
            />

            <p className='text-sm text-gray-500 mt-2'>
              Prevent the same person from being repeatedly processed too quickly.
            </p>
          </div>

          <div>
            <label className='block font-semibold mb-2'>
              Max Faces Per Frame
            </label>

            <input
              name='maxFacesPerFrame'
              type='number'
              min='1'
              max='20'
              value={settings.maxFacesPerFrame}
              onChange={handleChange}
              className='w-full border rounded-lg px-3 py-2'
            />

            <p className='text-sm text-gray-500 mt-2'>
              Maximum number of faces AI should process in a single image.
            </p>
          </div>
        </div>

        <div className='border-t pt-6'>
          <h2 className='text-2xl font-semibold mb-4'>
            Attendance Policy
          </h2>

          <div className='space-y-4'>
            <label className='flex items-center gap-3'>
              <input
                name='duplicatePrevention'
                type='checkbox'
                checked={settings.duplicatePrevention}
                onChange={handleChange}
                className='w-5 h-5'
              />

              <div>
                <p className='font-semibold'>
                  Prevent duplicate attendance
                </p>

                <p className='text-sm text-gray-500'>
                  A student can only be marked present once in the same session.
                </p>
              </div>
            </label>

            <label className='flex items-center gap-3'>
              <input
                name='saveUnknownFaces'
                type='checkbox'
                checked={settings.saveUnknownFaces}
                onChange={handleChange}
                className='w-5 h-5'
              />

              <div>
                <p className='font-semibold'>
                  Save unknown faces
                </p>

                <p className='text-sm text-gray-500'>
                  Store unrecognized face snapshots for later review.
                </p>
              </div>
            </label>

            <label className='flex items-center gap-3'>
              <input
                name='saveAttendanceSnapshots'
                type='checkbox'
                checked={settings.saveAttendanceSnapshots}
                onChange={handleChange}
                className='w-5 h-5'
              />

              <div>
                <p className='font-semibold'>
                  Save attendance snapshots
                </p>

                <p className='text-sm text-gray-500'>
                  Store captured images for audit and verification.
                </p>
              </div>
            </label>
          </div>
        </div>

        <div className='bg-gray-50 rounded-xl p-4'>
          <h3 className='font-semibold mb-2'>
            Current Configuration Preview
          </h3>

          <pre className='text-sm overflow-x-auto'>
            {JSON.stringify(settings, null, 2)}
          </pre>
        </div>

        <div className='flex gap-3'>
          <button
            type='submit'
            disabled={saving}
            className='bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400'
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>

          <button
            type='button'
            onClick={resetDefault}
            className='bg-gray-500 text-white px-5 py-2 rounded-lg hover:bg-gray-600'
          >
            Reset Default
          </button>
        </div>
      </form>
    </div>
  )
}

export default SettingsPage