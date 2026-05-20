function CaptureButton({
  onCapture,
  loading,
}) {
  return (
    <button
      onClick={onCapture}
      disabled={loading}
      className='bg-blue-500 text-white px-5 py-2 rounded-lg hover:bg-blue-600 transition disabled:bg-gray-400'
    >
      {loading
        ? 'Processing...'
        : 'Capture'}
    </button>
  )
}

export default CaptureButton