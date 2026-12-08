import { forwardRef, type HTMLAttributes } from 'react'
import clsx from 'clsx'

/** Scrollable content with the shared theme scrollbar. */
export const ScrollArea = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function ScrollArea({
  className, ...props
}, ref) {
  return <div ref={ref} className={clsx('studio-scrollbar min-h-0 overflow-auto', className)} {...props} />
})
