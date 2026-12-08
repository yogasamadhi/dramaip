import { useState, type Ref, type RefCallback } from 'react'

export function useControlState<T>(controlled: T | undefined, initial: T, onChange?: (value: T) => void) {
  const [internal, setInternal] = useState(initial)
  return [controlled ?? internal, (value: T) => {
    if (controlled === undefined) setInternal(value)
    onChange?.(value)
  }] as const
}

export function mergeControlRefs<T>(...refs: (Ref<T> | undefined)[]): RefCallback<T> {
  return (element) => {
    if (element === null) return
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') {
        const cleanup = ref(element)
        return typeof cleanup === 'function' ? cleanup : () => { ref(null) }
      }
      if (ref != null) {
        ref.current = element
        return () => { ref.current = null }
      }
    })
    return () => {
      for (const cleanup of cleanups) cleanup?.()
    }
  }
}
