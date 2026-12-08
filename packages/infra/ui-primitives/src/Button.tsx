import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import clsx from 'clsx'
import { ControlChild } from './ControlChild.tsx'
import { IconLoadingOutlineRegular } from './icons/index.tsx'
import './Button.css'

const variants = {
  primary: 'dr-button-primary',
  secondary: 'dr-button-secondary',
  ghost: 'dr-button-ghost',
  subtle: 'dr-button-subtle',
  outline: 'dr-button-outline',
  toolbar: 'dr-button-toolbar',
  danger: 'dr-button-danger',
} as const

const sizes = { sm: 'dr-button-sm', md: 'dr-button-md', lg: 'dr-button-lg' } as const

export type ButtonVariant = keyof typeof variants
export type ButtonSize = keyof typeof sizes

export type ButtonProps = {
  variant?: ButtonVariant | null | undefined
  size?: ButtonSize | null | undefined
  icon?: ReactNode
  loading?: boolean | undefined
  asChild?: boolean | undefined
  className?: string | undefined
  children?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>

/**
 * Render a button.
 * @param props.variant - visual family (default 'secondary').
 * @param props.size - control height (default 'md').
 * @param props.icon - optional leading 16px icon node.
 * @param props.loading - replaces the icon with a spinner and disables the button.
 * @param props.asChild - style the single child element instead of rendering a button.
 * @param ref - native button for focus management and overlay anchors.
 * @returns the button element; native button attributes pass through.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  variant = 'secondary', size = 'md', icon, loading, asChild, className, children, type, disabled, ...rest
}, ref) {
  const classes = clsx('dr-button-button', variant && variants[variant], size && sizes[size], className)
  if (asChild) return <ControlChild ref={ref} className={classes} {...rest}>{children}</ControlChild>
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading
        ? <span className={clsx("dr-button-icon", "dr-button-spinner")}><IconLoadingOutlineRegular /></span>
        : icon != null && <span className="dr-button-icon">{icon}</span>}
      {children}
    </button>
  )
})

export type IconButtonProps = Omit<ButtonProps, 'aria-label' | 'icon'> & { 'aria-label': string }

/**
 * Render a square icon-only button; its accessible name doubles as the tooltip.
 * @param props.aria-label - localized accessible name, required.
 * @returns the button element.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({
  className, title, ...props
}, ref) {
  return <Button ref={ref} title={title ?? props['aria-label']} className={clsx("dr-button-square", className)} {...props} />
})

/**
 * Render an unstyled button for dense, domain-specific controls (canvas,
 * timeline, editor gutters). It keeps the shared focus, disabled and
 * window-drag behavior without imposing control dimensions.
 * @returns the native button; attributes pass through.
 */
export const BareButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function BareButton({
  className, type, ...props
}, ref) {
  return <button ref={ref} type={type ?? 'button'} className={clsx("dr-button-bare", className)} {...props} />
})
