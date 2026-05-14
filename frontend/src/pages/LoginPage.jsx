import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../api/authApi'
import { saveAuthData } from '../utils/authStorage'

function LoginPage() {
    const navigate = useNavigate()

    const [form, setForm] = useState({
        email: '',
        password: '',
    })

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleChange = (event) => {
        const { name, value } = event.target

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!form.email || !form.password) {
            setError('Please enter email and password.')
            return
        }

        try {
            setLoading(true)
            setError('')

            const data = await login({
                email: form.email,
                password: form.password,
            })

            if (!data.token || !data.user) {
                setError('Invalid login response from backend.')
                return
            }

            saveAuthData({
                token: data.token,
                user: data.user,
            })

            if (data.user.role === 'admin') {
                navigate('/dashboard')
            } else if (data.user.role === 'teacher') {
                navigate('/attendance')
            } else {
                navigate('/attendance')
            }
        } catch (error) {
            console.error(error)
            setError('Login failed. Please check your email and password.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className='min-h-screen flex items-center justify-center bg-gray-100 px-4'>
            <form
                onSubmit={handleSubmit}
                className='bg-white w-full max-w-md rounded-2xl shadow-lg p-8 space-y-5'
            >
                <div>
                    <h1 className='text-3xl font-bold mb-2'>
                        Face Attendance
                    </h1>

                    <p className='text-gray-500'>
                        Login to continue to the system.
                    </p>
                </div>

                {error && (
                    <div className='bg-red-100 text-red-700 p-3 rounded-lg'>
                        {error}
                    </div>
                )}

                <div>
                    <label className='block font-semibold mb-2'>
                        Email
                    </label>

                    <input
                        name='email'
                        type='email'
                        value={form.email}
                        onChange={handleChange}
                        className='w-full border rounded-lg px-3 py-2'
                        placeholder='admin@gmail.com'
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
                        placeholder='Enter password'
                    />
                </div>

                <button
                    type='submit'
                    disabled={loading}
                    className='w-full bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400'
                >
                    {loading ? 'Logging in...' : 'Login'}
                </button>

                <div className='bg-gray-50 rounded-lg p-3 text-sm text-gray-600'>
                    <p className='font-semibold mb-1'>
                        Demo accounts suggestion:
                    </p>

                    <p>Admin: admin@gmail.com / 123456</p>
                    <p>Teacher: teacher@gmail.com / 123456</p>
                    <p>Student: student@gmail.com / 123456</p>
                </div>
            </form>
        </div>
    )
}

export default LoginPage