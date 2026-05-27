function RecognitionResult({
  result,
}) {
  if (!result) return null

  const students = Array.isArray(result.students)
    ? result.students
    : result.student
      ? [result.student]
      : []

  return (
    <div className='mt-6 bg-white p-5 rounded-xl shadow-md max-w-2xl'>
      <h2 className='text-2xl font-bold mb-4'>
        Recognition Result
      </h2>

      {students.length > 0 ? (
        <div className='space-y-3'>
          {students.map((student, index) => (
            <div key={`${student.id || index}-${index}`} className='border rounded-lg p-3'>
              <p className='mb-1'>
                <strong>Name:</strong>{' '}
                {student.name || student.fullName || student.full_name || 'Unknown'}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className='text-gray-500'>No recognized student payload received.</p>
      )}
    </div>
  )
}

export default RecognitionResult