function CameraView({ videoRef }) {
  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className='w-full max-w-2xl rounded-xl bg-black'
      style={{
        transform: 'scaleX(-1)',
      }}
    />
  )
}

export default CameraView