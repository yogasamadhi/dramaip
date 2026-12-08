/**
 * Font-family preference row rendered inside the font settings group, once
 * per font role: title + role description + a text field holding the
 * comma-separated family list. Blur or Enter normalizes and commits the list;
 * an empty field restores the built-in stack. The field shows the persisted
 * list and resets whenever that list changes.
 */
import { Input } from '@dramaip/infra-ui-primitives'
import type { PropsLocale, PropsRuntime, PropsStore } from '@dramaip/infra-ui-slots'
import { normalizeFontFamily, type FontRole } from '../theme-settings.ts'
import type {} from '@dramaip/infra-ui-settings/client'
import type { createFontRowStore } from './settings-store.ts'
import './FontSizeRow.css'
import './FontFamilyRow.css'

/** Injected business face: the row's font role and its write. */
export interface FontFamilyRowInjected {
  /** Font role this row edits. */
  role: FontRole
  /** Change this role's font list (normalized by the theme service). */
  setFontFamily: (value: string) => void
}

/** Full component props: runtime share + store share + locale seat + injected face. */
export type FontFamilyRowComponentProps =
  PropsRuntime<'settings.general.item'> & PropsStore<ReturnType<typeof createFontRowStore>>
  & PropsLocale<'settings.theme'> & FontFamilyRowInjected

/**
 * Render one font-family row.
 * @param props - composed slot props.
 * @returns the row element tree.
 */
export function FontFamilyRow({ t, role, setFontFamily, useStore }: FontFamilyRowComponentProps) {
  const value = useStore(s => s.fontFamilies[role])
  const title = t(`fontFamily.${role}.title`)
  const commit = (input: HTMLInputElement): void => {
    input.value = normalizeFontFamily(input.value)
    setFontFamily(input.value)
  }
  return (
    <div className="dr-font-size-row-row">
      <div className="dr-font-size-row-rowText">
        <div className="dr-font-size-row-title">{title}</div>
        <div className="dr-font-size-row-desc">{t(`fontFamily.${role}.description`)}</div>
      </div>
      <Input
        key={value}
        className={"dr-font-family-row-field" as string}
        defaultValue={value}
        placeholder={t('fontFamily.placeholder')}
        aria-label={title}
        spellCheck={false}
        autoComplete="off"
        onBlur={(event) => { commit(event.currentTarget) }}
        maxLength={200}
        onKeyDown={(event) => {
          // oxlint-disable-next-line typescript/no-deprecated -- Some IMEs report composition only through keyCode 229.
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    </div>
  )
}
