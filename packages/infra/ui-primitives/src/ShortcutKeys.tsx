/** Shared shortcut keycaps; callers supply the effective platform presentation. */
import './ShortcutKeys.css'
import clsx from 'clsx'

/**
 * Render one command's keycaps without owning binding defaults or localized copy.
 * @param props - effective key labels, presentation variant and optional interaction styling.
 * @returns unboxed keys by default, or tooltip keycaps with plus-separated combinations grouped together.
 */
export function ShortcutKeys({ keys, variant = 'plain', className }: { keys: readonly string[]; variant?: 'plain' | 'tooltip'; className?: string | undefined }) {
  return <span className={clsx("dr-shortcut-keys-keys", variant === 'tooltip' && "dr-shortcut-keys-tooltip", variant === 'tooltip' && keys.includes('+') && "dr-shortcut-keys-joined", className)}>{keys.map((key, index) => <kbd key={index} className={key === '+' ? "dr-shortcut-keys-separator" : "dr-shortcut-keys-key"}>{key}</kbd>)}</span>
}
