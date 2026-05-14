function CapturedImage({
  capturedImage,
}) {
  if (!capturedImage) return null

  return (
    <div className='mt-6'>
      <h2 className='text-2xl font-bold mb-4'>
        Captured Image
      </h2>

      <img
        src={capturedImage}
        alt='Captured'
        className='w-full max-w-2xl rounded-xl'
      />
    </div>
  )
}

export default CapturedImage