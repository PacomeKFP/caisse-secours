import { useState, useEffect } from 'react'

interface ScrollSnapshot {
  y: number
  descending: boolean
}

const listeners = new Set<(snapshot: ScrollSnapshot) => void>()
let lastY = 0
let lastDescending = false
let listening = false
let queued = false

function currentSnapshot(): ScrollSnapshot {
  return { y: window.scrollY, descending: lastDescending }
}

function onScroll() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    const y = window.scrollY
    if (y > 320 && y > lastY + 6) lastDescending = true
    else if (y < lastY - 6 || y < 140) lastDescending = false
    lastY = y
    queued = false
    const snapshot = currentSnapshot()
    listeners.forEach((notify) => notify(snapshot))
  })
}

function subscribe(notify: (snapshot: ScrollSnapshot) => void): () => void {
  listeners.add(notify)
  if (!listening) {
    listening = true
    lastY = window.scrollY
    window.addEventListener('scroll', onScroll, { passive: true })
  }
  return () => {
    listeners.delete(notify)
  }
}

export function useScrollState(): ScrollSnapshot {
  const [snapshot, setSnapshot] = useState<ScrollSnapshot>({ y: 0, descending: false })

  useEffect(() => subscribe(setSnapshot), [])

  return snapshot
}
