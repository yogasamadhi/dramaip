// Surfaces: page and content containers (card, panel, toolbar, page header,
// disclosure). They carry layout and the theme's surface tokens only.

import type { HTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'
import './Surfaces.css'

/** Render a raised content card as an `<article>`. */
export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <article className={clsx("dr-surfaces-card", className)} {...props} />
}

/** Render a flat bordered region as a `<section>`. */
export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={clsx("dr-surfaces-panel", className)} {...props} />
}

/** Render a horizontal row of actions with the toolbar role. */
export function Toolbar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="toolbar" className={clsx("dr-surfaces-toolbar", className)} {...props} />
}

/**
 * Render a page header.
 * @param props.eyebrow - small context line above the title.
 * @param props.actions - controls aligned to the end of the header.
 * @returns the header element; the title is the page's `<h1>`.
 */
export function PageHeader(props: {
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={clsx("dr-surfaces-header", props.className)}>
      <div className="dr-surfaces-heading">
        {props.eyebrow ? <p className="dr-surfaces-eyebrow">{props.eyebrow}</p> : null}
        <h1 className="dr-surfaces-title">{props.title}</h1>
        {props.description ? <p className="dr-surfaces-description">{props.description}</p> : null}
      </div>
      {props.actions ? <div className="dr-surfaces-actions">{props.actions}</div> : null}
    </header>
  )
}

/**
 * Render a native `<details>` disclosure; keyboard behavior and the `open`
 * attribute stay the platform's.
 * @param props.summary - the always-visible summary row.
 * @returns the details element.
 */
export function Disclosure({ summary, summaryClassName, className, children, ...props }:
  Omit<HTMLAttributes<HTMLDetailsElement>, 'title'> & {
    summary: ReactNode
    summaryClassName?: string
    open?: boolean
  }) {
  return (
    <details className={clsx("dr-surfaces-disclosure", className)} {...props}>
      <summary className={clsx("dr-surfaces-summary", summaryClassName)}>{summary}</summary>
      <div className="dr-surfaces-body">{children}</div>
    </details>
  )
}
