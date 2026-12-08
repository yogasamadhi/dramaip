import {
  Children, createContext, forwardRef, isValidElement, useContext, useId,
  type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type MouseEvent,
} from 'react'
import clsx from 'clsx'
import { ControlChild } from './ControlChild.tsx'
import { useControlState } from './control-state.ts'
import { Menu } from './Menu.tsx'
import './DropdownMenu.css'

const MenuState = createContext({ open: false, change: (_open: boolean) => {}, id: '' })
const RadioState = createContext({ value: '', select: (_value: string) => {} })
type ContentProps = HTMLAttributes<HTMLDivElement> & {
  align?: 'start' | 'end' | 'center'
  side?: 'top' | 'bottom' | 'left' | 'right'
}
type TriggerProps = ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }

const DropdownTrigger = forwardRef<HTMLButtonElement, TriggerProps>(function DropdownTrigger({
  asChild, onClick, onKeyDown, ...props
}, ref) {
  const { open, change, id } = useContext(MenuState)
  const common: ButtonHTMLAttributes<HTMLButtonElement> = {
    ...props,
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    onClick: event => { onClick?.(event); if (!event.defaultPrevented && !props.disabled) change(!open) },
    onKeyDown: event => {
      onKeyDown?.(event)
      if (event.defaultPrevented || props.disabled || !['Enter', ' ', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      change(!open)
    },
  }
  return asChild ? <ControlChild {...common} ref={ref} /> : <button type="button" {...common} ref={ref} />
})

const DropdownContent = forwardRef<HTMLDivElement, ContentProps>(function DropdownContent({
  className, align: _align, side: _side, ...props
}, ref) {
  const { id } = useContext(MenuState)
  return <div {...props} id={id} ref={ref} className={clsx('dr-dropdown-menu-content', className)} />
})

function DropdownRoot({ children, open, defaultOpen = false, onOpenChange }: {
  children?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const id = useId()
  const [visible, change] = useControlState(open, defaultOpen, onOpenChange)
  const parts = Children.toArray(children)
  const popup = parts.find(child => isValidElement<ContentProps>(child) && child.type === DropdownContent)
  const props = isValidElement<ContentProps>(popup) ? popup.props : {}
  return <MenuState.Provider value={{ open: visible, change, id }}>
    <Menu
      open={visible}
      anchor={parts.filter(child => child !== popup)}
      onClose={() => { change(false) }}
      align={props.align === 'end' ? 'end' : 'start'}
      side={props.side === 'top' || props.side === 'right' ? props.side : 'bottom'}
      autoFocus
      portal
    >{popup}</Menu>
  </MenuState.Provider>
}

type ItemProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onSelect'> & {
  asChild?: boolean
  onSelect?: (event: MouseEvent<HTMLButtonElement>) => void
  checked?: boolean
}
const DropdownItem = forwardRef<HTMLButtonElement, ItemProps>(function DropdownItem({
  asChild, className, onClick, onSelect, checked, disabled, ...props
}, ref) {
  const { change } = useContext(MenuState)
  const common: ButtonHTMLAttributes<HTMLButtonElement> = {
    ...props,
    role: checked === undefined ? 'menuitem' : 'menuitemradio',
    'aria-checked': checked,
    'aria-disabled': disabled,
    tabIndex: -1,
    className: clsx('dr-dropdown-menu-item', className),
    onClick: event => {
      if (disabled) { event.preventDefault(); return }
      onClick?.(event)
      if (event.defaultPrevented) return
      onSelect?.(event)
      if (!event.defaultPrevented) change(false)
    },
  }
  return asChild ? <ControlChild {...common} ref={ref} /> : <button type="button" {...common} ref={ref} disabled={disabled} />
})

function RadioGroup({ value, defaultValue = '', onValueChange, ...props }: HTMLAttributes<HTMLDivElement> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}) {
  const [current, select] = useControlState(value, defaultValue, onValueChange)
  return <RadioState.Provider value={{ value: current, select }}><div role="group" {...props} /></RadioState.Provider>
}

const DropdownRadioItem = forwardRef<HTMLButtonElement, ItemProps & { value: string }>(function DropdownRadioItem({
  value, onSelect, children, ...props
}, ref) {
  const radio = useContext(RadioState)
  const checked = radio.value === value
  return <DropdownItem {...props} ref={ref} checked={checked} onSelect={event => {
    onSelect?.(event)
    if (!event.defaultPrevented) radio.select(value)
  }}>{children}</DropdownItem>
})

const DropdownLabel = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function DropdownLabel({ className, ...props }, ref) {
  return <div ref={ref} className={clsx('dr-dropdown-menu-label', className)} {...props} />
})
const DropdownSeparator = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function DropdownSeparator({ className, ...props }, ref) {
  return <div ref={ref} role="separator" className={clsx('dr-dropdown-menu-separator', className)} {...props} />
})
const DropdownItemIndicator = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(function DropdownItemIndicator({ className, ...props }, ref) {
  return <span ref={ref} aria-hidden="true" className={clsx('dr-dropdown-menu-indicator', className)} {...props} />
})

export const DropdownMenu = Object.assign(DropdownRoot, {
  Trigger: DropdownTrigger,
  Content: DropdownContent,
  Item: DropdownItem,
  Label: DropdownLabel,
  Separator: DropdownSeparator,
  RadioGroup,
  RadioItem: DropdownRadioItem,
  ItemIndicator: DropdownItemIndicator,
})
