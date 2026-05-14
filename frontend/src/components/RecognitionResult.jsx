function RecognitionResult({
  result,
}) {
  if (!result) return null

  return (
    <div className='mt-6 bg-white p-5 rounded-xl shadow-md max-w-2xl'>
      <h2 className='text-2xl font-bold mb-4'>
        Recognition Result
      </h2>

      <p className='mb-2'>
        <strong>Name:</strong>{' '}
        {result.student?.name ||
          'Unknown'}
      </p>

      <p>
        <strong>Confidence:</strong>{' '}
        {result.confidence}
      </p>
    </div>
  )
}

export default RecognitionResult