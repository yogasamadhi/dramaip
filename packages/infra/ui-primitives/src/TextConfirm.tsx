// TextConfirm: a promise-returning dialog that keeps an action behind typing
// an exact phrase. One TextConfirmProvider mounted at the render root presents
// every textConfirmDialog() request; a newer request declines the one still
// open.

import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import { useControlLabels } from './ControlLabels.tsx'
import { Dialog, DialogFooter } from './Dialog.tsx'
import { Input } from './Input.tsx'
import './TextConfirm.css'

export type TextConfirmDialogOptions = {
  title?: string
  description: string
  /** The exact phrase the user has to type before the confirm action unlocks. */
  confirmText: string
  /** Accessible label of the field the phrase is typed into. */
  inputLabel: string
  placeholder?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` uses the danger title, confirm text and button. */
  tone?: 'default' | 'danger'
}

type TextConfirmRequest = TextConfirmDialogOptions & { resolve(typed: string | null): void }

let present: ((request: TextConfirmRequest) => void) | undefined

/**
 * Ask the user to type an exact phrase to confirm an action.
 * @param options - the description, the phrase to type and the field's label.
 * @returns the typed phrase when the user confirms; null on cancel, dismissal,
 * a newer request, or when no TextConfirmProvider is mounted.
 */
export function textConfirmDialog(options: TextConfirmDialogOptions): Promise<string | null> {
  if (present === undefined) return Promise.resolve(null)
  const show = present
  return new Promise<string | null>(resolve => { show({ ...options, resolve }) })
}

/**
 * Present textConfirmDialog() requests for the tree below.
 * @returns the children followed by the confirmation dialog.
 */
export function TextConfirmProvider({ children }: { children?: ReactNode }) {
  const labels = useControlLabels()
  const [request, setRequest] = useState<TextConfirmRequest>()
  const [typed, setTyped] = useState('')

  useEffect(() => {
    present = next => {
      setTyped('')
      setRequest(current => {
        current?.resolve(null)
        return next
      })
    }
    return () => { present = undefined }
  }, [])

  const danger = request?.tone === 'danger'
  const matched = request !== undefined && typed === request.confirmText
  const finish = (value: string | null): void => {
    request?.resolve(value)
    setRequest(undefined)
    setTyped('')
  }

  return (
    <>
      {children}
      <Dialog open={request !== undefined} onOpenChange={open => { if (!open) finish(null) }}>
        <Dialog.Content hideClose className="dr-text-confirm-confirm">
          <Dialog.Title>{request?.title ?? (danger ? labels.dangerTitle : labels.confirmTitle)}</Dialog.Title>
          <Dialog.Description>{request?.description}</Dialog.Description>
          <label className="dr-text-confirm-field">
            <span className="dr-text-confirm-fieldLabel">{request?.inputLabel}</span>
            <Input
              value={typed}
              placeholder={request?.placeholder}
              onChange={event => { setTyped(event.currentTarget.value) }}
            />
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { finish(null) }}>{request?.cancelLabel ?? labels.cancel}</Button>
            <Button variant={danger ? 'danger' : 'primary'} disabled={!matched} onClick={() => { finish(typed) }}>
              {request?.confirmLabel ?? (danger ? labels.dangerConfirm : labels.confirm)}
            </Button>
          </DialogFooter>
        </Dialog.Content>
      </Dialog>
    </>
  )
}
