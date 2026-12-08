import { createContext, forwardRef, useContext, useId, type HTMLAttributes, type ButtonHTMLAttributes } from 'react'
import clsx from 'clsx'
import { ControlChild } from './ControlChild.tsx'
import { useControlState } from './control-state.ts'
import './Tabs.css'

type Direction = 'horizontal' | 'vertical'
const TabState = createContext({
  id: '', selected: '', select: (_value: string) => {},
  orientation: 'horizontal' as Direction, activationMode: 'automatic' as 'manual' | 'automatic',
})

function TabsRoot({
  value, defaultValue = '', onValueChange, orientation = 'horizontal', activationMode = 'automatic', ...props
}: HTMLAttributes<HTMLDivElement> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  orientation?: Direction
  activationMode?: 'manual' | 'automatic'
}) {
  const id = useId()
  const [selected, select] = useControlState(value, defaultValue, onValueChange)
  return <TabState.Provider value={{ id, selected, select, orientation, activationMode }}>
    <div data-orientation={orientation} {...props} />
  </TabState.Provider>
}

const TabsList = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function TabsList({
  className, onKeyDown, dir, ...props
}, ref) {
  const { orientation } = useContext(TabState)
  return <div
    {...props}
    ref={ref}
    role="tablist"
    dir={dir}
    aria-orientation={orientation}
    className={clsx('dr-tabs-list', className)}
    onKeyDown={event => {
      onKeyDown?.(event)
      if (event.defaultPrevented) return
      const rtl = (dir ?? getComputedStyle(event.currentTarget).direction) === 'rtl'
      const nextKey = orientation === 'vertical' ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight'
      const previousKey = orientation === 'vertical' ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft'
      if (![nextKey, previousKey, 'Home', 'End'].includes(event.key)) return
      const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled):not([aria-disabled="true"])')]
        .filter(item => item.closest('[role="tablist"]') === event.currentTarget)
      if (items.length === 0) return
      const active = items.indexOf(event.target as HTMLElement)
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : (Math.max(active, 0) + (event.key === nextKey ? 1 : -1) + items.length) % items.length
      event.preventDefault()
      items[index]?.focus()
    }}
  />
})

const TabsTrigger = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { value: string; asChild?: boolean }>(function TabsTrigger({
  value, asChild, className, onClick, onFocus, ...props
}, ref) {
  const { id, selected, select, activationMode, orientation } = useContext(TabState)
  const active = selected === value
  const common: ButtonHTMLAttributes<HTMLButtonElement> = {
    ...props,
    type: 'button',
    role: 'tab',
    id: id + '-tab-' + value,
    'aria-selected': active,
    'aria-controls': id + '-panel-' + value,
    tabIndex: active || !selected ? 0 : -1,
    className: clsx('dr-tabs-trigger', className),
    onClick: event => {
      onClick?.(event)
      if (!event.defaultPrevented && !props.disabled && !active) select(value)
    },
    onFocus: event => {
      onFocus?.(event)
      if (!event.defaultPrevented && !props.disabled && !active && activationMode === 'automatic') select(value)
    },
  }
  const states = { 'data-state': active ? 'active' : 'inactive', 'data-orientation': orientation, 'data-disabled': props.disabled ? '' : undefined }
  return asChild ? <ControlChild {...common} {...states} ref={ref} /> : <button {...common} {...states} ref={ref} />
})

const TabsContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { value: string; forceMount?: boolean }>(function TabsContent({
  value, forceMount, className, children, hidden, ...props
}, ref) {
  const { id, selected, orientation } = useContext(TabState)
  const active = selected === value
  return <div
    {...props}
    ref={ref}
    role="tabpanel"
    id={id + '-panel-' + value}
    aria-labelledby={id + '-tab-' + value}
    data-state={active ? 'active' : 'inactive'}
    data-orientation={orientation}
    tabIndex={0}
    hidden={hidden ?? !active}
    className={clsx('dr-tabs-content', className)}
  >{active || forceMount ? children : null}</div>
})

export const Tabs = Object.assign(TabsRoot, { List: TabsList, Trigger: TabsTrigger, Content: TabsContent })
