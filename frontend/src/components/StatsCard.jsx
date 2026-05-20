function StatsCard({
  title,
  value,
  color,
}) {
  return (
    <div
      className={`bg-white p-6 rounded-2xl shadow-md border-l-8 ${color}`}
    >
      <h3 className='text-gray-500 text-lg mb-2'>
        {title}
      </h3>

      <p className='text-4xl font-bold'>
        {value}
      </p>
    </div>
  )
}

export default StatsCard