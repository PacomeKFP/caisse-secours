import { useEffect } from 'react'

type BackHandler = () => boolean

const stack: BackHandler[] = []

export function pushBackHandler(handler: BackHandler): () => void {
  stack.push(handler)
  return () => {
    const index = stack.indexOf(handler)
    if (index >= 0) stack.splice(index, 1)
  }
}

export function runBackHandlers(): boolean {
  for (let index = stack.length - 1; index >= 0; index -= 1) {
    try {
      if (stack[index]()) return true
    } catch {
      /* handler suivant */
    }
  }
  return false
}

export function useBackHandler(active: boolean, handler: () => void): void {
  useEffect(() => {
    if (!active) return
    return pushBackHandler(() => {
      handler()
      return true
    })
  }, [active, handler])
}
