import {
  createContext, forwardRef, useContext, useId, useRef, type ButtonHTMLAttributes,
  type HTMLAttributes, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { IconButton } from './Button.tsx'
import { ControlChild } from './ControlChild.tsx'
import { useControlLabels } from './ControlLabels.tsx'
import { mergeControlRefs, useControlState } from './control-state.ts'
import { IconCloseOutlineRegular } from './icons/index.tsx'
import { useModalLayer } from './useModalLayer.ts'
import './Dialog.css'

const DialogState = createContext({
  open: false, setOpen: (_open: boolean) => {}, id: '', modal: true,
})

function DialogRoot({ children, open, defaultOpen = false, onOpenChange, modal = true }: {
  children?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  modal?: boolean
}) {
  const id = useId()
  const [visible, setOpen] = useControlState(open, defaultOpen, onOpenChange)
  return <DialogState.Provider value={{ open: visible, setOpen, id, modal }}>{children}</DialogState.Provider>
}

type ActionProps = ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }

const DialogTrigger = forwardRef<HTMLButtonElement, ActionProps>(function DialogTrigger({ asChild, onClick, ...props }, ref) {
  const { id, open, setOpen } = useContext(DialogState)
  const common: ButtonHTMLAttributes<HTMLButtonElement> = { ...props, 'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': id,
    onClick: event => { onClick?.(event); if (!event.defaultPrevented) setOpen(true) },
  }
  return asChild ? <ControlChild {...common} ref={ref} /> : <button type="button" {...common} ref={ref} />
})

const DialogClose = forwardRef<HTMLButtonElement, ActionProps>(function DialogClose({ asChild, onClick, ...props }, ref) {
  const { setOpen } = useContext(DialogState)
  const common: ButtonHTMLAttributes<HTMLButtonElement> = { ...props,
    onClick: event => { onClick?.(event); if (!event.defaultPrevented) setOpen(false) },
  }
  return asChild ? <ControlChild {...common} ref={ref} /> : <button type="button" {...common} ref={ref} />
})

type ContentProps = HTMLAttributes<HTMLDivElement> & { closeLabel?: string; hideClose?: boolean }
const Panel = forwardRef<HTMLDivElement, ContentProps & { side?: 'left' | 'right' }>(function Panel({
  className, children, closeLabel, hideClose, side, ...props
}, ref) {
  const { open, setOpen, id, modal } = useContext(DialogState)
  const labels = useControlLabels()
  const dialog = useRef<HTMLDivElement | null>(null)
  const close = () => { setOpen(false) }
  useModalLayer(dialog, open, close)
  if (!open) return null
  return createPortal(<>
    {modal && <div className="dr-dialog-overlay" aria-hidden="true" onClick={close} />}
    <div
      id={id}
      role="dialog"
      aria-modal={modal || undefined}
      aria-labelledby={id + '-title'}
      aria-describedby={id + '-description'}
      tabIndex={-1}
      {...props}
      ref={mergeControlRefs(dialog, ref)}
      className={clsx(side ? 'dr-dialog-drawer' : 'dr-dialog-dialog', className)}
      data-side={side}
      data-state="open"
    >
      {children}
      {!hideClose && <IconButton
        aria-label={closeLabel ?? (side ? labels.closeDrawer : labels.close)}
        variant="ghost" size="sm" className="dr-dialog-close" onClick={close}
      ><IconCloseOutlineRegular /></IconButton>}
    </div>
  </>, document.body)
})

const DialogContent = forwardRef<HTMLDivElement, ContentProps>(function DialogContent(props, ref) {
  return <Panel {...props} ref={ref} />
})

const DrawerContent = forwardRef<HTMLDivElement, ContentProps & { side?: 'left' | 'right' }>(function DrawerContent({
  side = 'right', ...props
}, ref) {
  return <Panel {...props} side={side} ref={ref} />
})

const DialogTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(function DialogTitle({ className, ...props }, ref) {
  const { id } = useContext(DialogState)
  return <h2 id={id + '-title'} ref={ref} className={clsx('dr-dialog-title', className)} {...props} />
})

const DialogDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(function DialogDescription({ className, ...props }, ref) {
  const { id } = useContext(DialogState)
  return <p id={id + '-description'} ref={ref} className={clsx('dr-dialog-description', className)} {...props} />
})

const dialogParts = { Trigger: DialogTrigger, Close: DialogClose, Title: DialogTitle, Description: DialogDescription }
export const Dialog = Object.assign((props: Parameters<typeof DialogRoot>[0]) => <DialogRoot {...props} />, dialogParts, { Content: DialogContent })
export const Drawer = Object.assign((props: Parameters<typeof DialogRoot>[0]) => <DialogRoot {...props} />, dialogParts, { Content: DrawerContent })

export function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('dr-dialog-footer', className)} {...props} />
}
