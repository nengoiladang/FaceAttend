import { useEffect, useEffectEvent } from 'react'

// Defer until after mount so StrictMode's probe mount does not issue duplicate requests.
export default function useInitialLoad(load) {
  const start = useEffectEvent(load)
  useEffect(() => {
    const timer = setTimeout(() => start(), 0)
    return () => clearTimeout(timer)
  }, [])
}
