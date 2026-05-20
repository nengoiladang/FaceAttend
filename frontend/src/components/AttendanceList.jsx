function AttendanceList({attendanceList,})
{
  return (
    <div className='mt-8'>
      <h2 className='text-3xl font-bold mb-6'>
        Attendance List
      </h2>

      {attendanceList.length === 0 ? (
        <div className='bg-white p-5 rounded-xl shadow-md max-w-2xl'>
          <p className='text-gray-500'>
            No attendance records yet.
          </p>
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          {attendanceList.map(
            (entry, index) => (
              <div
                key={index}
                className='bg-white p-5 rounded-xl shadow-md max-w-2xl hover:shadow-xl transition'
              >
                <div className='flex items-center justify-between mb-3'>
                  <h3 className='text-xl font-semibold'>
                    {entry.student?.name ||
                      'Unknown'}
                  </h3>

                  <span className='bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm'>
                    Present
                  </span>
                </div>

                <p className='mb-2 text-gray-700'>
                  <strong>
                    Confidence:
                  </strong>{' '}
                  {entry.confidence}
                </p>

                <p className='text-gray-500 text-sm'>
                  {new Date(
                    entry.timestamp
                  ).toLocaleString()}
                </p>
              </div>
            )
          )}
        </div>
      )}
    </div>
  )
}

export default AttendanceList