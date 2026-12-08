import { cloneElement, forwardRef, isValidElement, type HTMLAttributes, type Ref } from 'react'
import clsx from 'clsx'
import { mergeControlRefs } from './control-state.ts'

/** Apply control props to the element supplied by its caller, e.g. a styled link. */
export const ControlChild = forwardRef<HTMLElement, HTMLAttributes<HTMLElement>>(function ControlChild({
  children, ...props
}, ref) {
  if (!isValidElement<Record<string, unknown> & { ref?: Ref<HTMLElement> }>(children)) return null
  const child = children
  const merged: Record<string, unknown> = { ...props, ...child.props }
  for (const [name, handler] of Object.entries(props)) {
    const childHandler = child.props[name]
    if (/^on[A-Z]/u.test(name) && typeof handler === 'function' && typeof childHandler === 'function') {
      merged[name] = (event: { defaultPrevented: boolean }) => {
        childHandler(event)
        if (!event.defaultPrevented) handler(event)
      }
    }
  }
  merged.className = clsx(props.className, typeof child.props.className === 'string' && child.props.className)
  merged.style = { ...props.style, ...child.props.style as object | undefined }
  merged.ref = mergeControlRefs(child.props.ref, ref)
  return cloneElement(child, merged)
})
