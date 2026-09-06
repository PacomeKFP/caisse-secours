import { useState, useEffect } from 'react'

export function useScrollState() {
  const [y, setY] = useState(0)
  const [descending, setDescending] = useState(false)

  useEffect(() => {
    let last = window.scrollY
    let queued = false
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        const current = window.scrollY
        setY(current)
        if (current > 320 && current > last + 6) setDescending(true)
        else if (current < last - 6 || current < 140) setDescending(false)
        last = current
        queued = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return { y, descending }
}
