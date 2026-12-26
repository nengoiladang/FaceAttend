import { asUTC } from '../utils/recognition'
import useInitialLoad from '../utils/useInitialLoad'
import { useMemo, useState } from 'react'
import {
    getUsers,
    createUser,
    updateUserRole,
    updateUserStatus,
    deleteUser,
} from '../api/userApi'

function UsersPage() {
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState('')
    const [roleFilter, setRoleFilter] = useState('all')

    const [form, setForm] = useState({
        fullName: '',
        email: '',
        password: '',
        role: 'teacher',
    })

    const fetchUsers = async () => {
        try {
            setLoading(true)
            setError('')

            const data = await getUsers()

            setUsers(data.users || data || [])
        } catch (error) {
            console.error(error)
            const msg = error?.response?.data?.detail || error?.message || String(error)
            setError(`Không thể tải tài khoản: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    const filteredUsers = useMemo(() => {
        return users
            .filter((u) => u.role !== 'student')
            .filter((user) => {
            const matchKeyword =
                user.fullName?.toLowerCase().includes(keyword.toLowerCase()) ||
                user.email?.toLowerCase().includes(keyword.toLowerCase())

            const matchRole =
                roleFilter === 'all' || user.role === roleFilter

            return matchKeyword && matchRole
        })
    }, [users, keyword, roleFilter])

    const handleChange = (event) => {
        const { name, value } = event.target

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!form.fullName || !form.email || !form.password) {
            setError('Hãy nhập họ tên, email và mật khẩu.')
            return
        }

        try {
            setLoading(true)
            setError('')

            await createUser(form)

            setForm({
                fullName: '',
                email: '',
                password: '',
                role: 'teacher',
            })

            await fetchUsers()
        } catch (error) {
            console.error(error)
            const msg = error?.response?.data?.detail || error?.message || String(error)
            setError(`Không thể tạo tài khoản: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    const handleRoleChange = async (userId, role) => {
        try {
            setLoading(true)
            setError('')

            await updateUserRole(userId, role)

            setUsers((prev) =>
                prev.map((user) =>
                    user.id === userId
                        ? {
                            ...user,
                            role,
                        }
                        : user
                )
            )
        } catch (error) {
            console.error(error)
            const msg = error?.response?.data?.detail || error?.message || String(error)
            setError(`Không thể đổi vai trò: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    const handleStatusChange = async (userId, status) => {
        try {
            setLoading(true)
            setError('')

            await updateUserStatus(userId, status)

            setUsers((prev) =>
                prev.map((user) =>
                    user.id === userId
                        ? {
                            ...user,
                            status,
                        }
                        : user
                )
            )
        } catch (error) {
            console.error(error)
            const msg = error?.response?.data?.detail || error?.message || String(error)
            setError(`Không thể đổi trạng thái: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (userId) => {
        const confirmed = window.confirm(
            'Xóa tài khoản này?'
        )

        if (!confirmed) return

        try {
            setLoading(true)
            setError('')

            await deleteUser(userId)

            setUsers((prev) =>
                prev.filter((user) => user.id !== userId)
            )
        } catch (error) {
            console.error(error)
            const msg = error?.response?.data?.detail || error?.message || String(error)
            setError(`Không thể xóa tài khoản: ${msg}`)
        } finally {
            setLoading(false)
        }
    }

    useInitialLoad(fetchUsers)

    return (
        <div className='space-y-6'>
            <div>
                <h1 className='text-4xl font-bold mb-2'>
                    Tài khoản
                </h1>

                <p className='text-gray-500'>
                    Quản lý tài khoản giảng viên và quản trị viên.
                </p>
            </div>

            {error && (
                <div className='bg-red-100 text-red-700 p-4 rounded-lg max-w-4xl'>
                    {error}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className='bg-white rounded-xl shadow-md p-6 max-w-4xl space-y-4'
            >
                <h2 className='text-2xl font-semibold'>
                    Thêm tài khoản
                </h2>

                <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <div>
                        <label className='block font-semibold mb-2'>
                            Họ và tên
                        </label>

                        <input
                            name='fullName'
                            value={form.fullName}
                            onChange={handleChange}
                            className='w-full border rounded-lg px-3 py-2'
                            placeholder='Nguyễn Văn A'
                        />
                    </div>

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
                            placeholder='ten@truong.edu.vn'
                        />
                    </div>

                    <div>
                        <label className='block font-semibold mb-2'>
                            Mật khẩu
                        </label>

                        <input
                            name='password'
                            type='password'
                            value={form.password}
                            onChange={handleChange}
                            className='w-full border rounded-lg px-3 py-2'
                            placeholder='Nhập mật khẩu'
                        />
                    </div>

                    <div>
                        <label className='block font-semibold mb-2'>
                            Vai trò
                        </label>

                        <select
                            name='role'
                            value={form.role}
                            onChange={handleChange}
                            className='w-full border rounded-lg px-3 py-2'
                        >
                            <option value='admin'>Quản trị viên</option>
                            <option value='teacher'>Giảng viên</option>
                        </select>
                    </div>
                </div>

                <button
                    type='submit'
                    disabled={loading}
                    className='bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400'
                >
                    {loading ? 'Đang lưu…' : 'Tạo tài khoản'}
                </button>
            </form>

            <div className='bg-white rounded-xl shadow-md p-6'>
                <div className='flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-4'>
                    <div>
                        <h2 className='text-2xl font-semibold'>
                            Danh sách tài khoản
                        </h2>

                        <p className='text-gray-500'>
                            {filteredUsers.length} tài khoản
                        </p>
                    </div>

                    <div className='grid grid-cols-1 lg:grid-cols-3 gap-3'>
                        <input
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            className='border rounded-lg px-3 py-2'
                            placeholder='Tìm tên hoặc email'
                        />

                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className='border rounded-lg px-3 py-2'
                        >
                            <option value='all'>Tất cả vai trò</option>
                            <option value='admin'>Quản trị viên</option>
                            <option value='teacher'>Giảng viên</option>
                        </select>

                        <button
                            onClick={fetchUsers}
                            disabled={loading}
                            className='bg-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-gray-400'
                        >
                            Tải lại
                        </button>
                    </div>
                </div>

                {loading && (
                    <p className='text-gray-500'>
                        Đang tải tài khoản…
                    </p>
                )}

                {!loading && filteredUsers.length === 0 && (
                    <p className='text-gray-500'>
                        Chưa có tài khoản.
                    </p>
                )}

                {filteredUsers.length > 0 && (
                    <div className='overflow-x-auto'>
                        <table className='w-full border-collapse'>
                            <thead>
                                <tr className='bg-gray-100'>
                                    <th className='text-left p-3 border-b'>
                                        Họ và tên
                                    </th>

                                    <th className='text-left p-3 border-b'>
                                        Email
                                    </th>

                                    <th className='text-left p-3 border-b'>
                                        Vai trò
                                    </th>

                                    <th className='text-left p-3 border-b'>
                                        Trạng thái
                                    </th>

                                    <th className='text-left p-3 border-b'>
                                        Ngày tạo
                                    </th>

                                    <th className='text-left p-3 border-b'>
                                        Thao tác
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredUsers.map((user) => (
                                    <tr key={user.id}>
                                        <td className='p-3 border-b'>
                                            {user.fullName}
                                        </td>

                                        <td className='p-3 border-b'>
                                            {user.email}
                                        </td>

                                        <td className='p-3 border-b'>
                                            <select
                                                value={user.role}
                                                onChange={(e) =>
                                                    handleRoleChange(user.id, e.target.value)
                                                }
                                                className='border rounded-lg px-2 py-1'
                                            >
                                                <option value='admin'>Quản trị viên</option>
                                                <option value='teacher'>Giảng viên</option>
                                            </select>
                                        </td>

                                        <td className='p-3 border-b'>
                                            <select
                                                value={user.status || 'active'}
                                                onChange={(e) =>
                                                    handleStatusChange(user.id, e.target.value)
                                                }
                                                className='border rounded-lg px-2 py-1'
                                            >
                                                <option value='active'>Hoạt động</option>
                                                <option value='inactive'>Đã khóa</option>
                                            </select>
                                        </td>

                                        <td className='p-3 border-b'>
                                            {user.createdAt ? asUTC(user.createdAt).toLocaleDateString('vi-VN') : '-'}
                                        </td>

                                        <td className='p-3 border-b'>
                                            <button
                                                onClick={() => handleDelete(user.id)}
                                                className='bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600'
                                            >
                                                Xóa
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

export default UsersPage