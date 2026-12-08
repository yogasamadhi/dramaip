import { useEffect, useState, type FormEvent } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsLocale, PropsRuntime } from '@dramaip/infra-ui-slots'
import { Button, Input } from '@dramaip/infra-ui-primitives'
import type {} from '@dramaip/infra-settings-controller/remote'

type Settings = Context['remote']['settings']
type Plugin = Extract<Awaited<ReturnType<Settings['listPlugins']>>, { ok: true }>['value'][number]
type PluginAction = Parameters<Settings['managePlugins']>[0]

export function PluginsSection({ settings, t }: PropsRuntime<'settings.section'> & PropsLocale<'system'> & { settings: Settings }) {
  const [plugins, setPlugins] = useState<Plugin[]>()
  const [source, setSource] = useState('')
  const [working, setWorking] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [error, setError] = useState<string>()
  useEffect(() => {
    let live = true
    void settings.listPlugins().then(result => {
      if (!live) return
      if (result.ok) setPlugins(result.value)
      else setError(result.error.message)
    }).catch((cause: unknown) => { if (live) setError(String(cause)) })
    return () => { live = false }
  }, [settings])

  const run = async (action: PluginAction, input: string) => {
    if (working) return
    setWorking(true)
    setError(undefined)
    setNotice(undefined)
    try {
      const result = await settings.managePlugins(action, input)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      setPlugins(result.value.plugins)
      if (action === 'add') setSource('')
      setNotice(t(result.value.restartRequired ? 'plugins.restart' : 'plugins.saved'))
    } catch (cause) {
      setError(String(cause))
    } finally {
      setWorking(false)
    }
  }

  const install = (event: FormEvent) => {
    event.preventDefault()
    if (source.trim()) void run('add', source)
  }

  return <section className="flex flex-col gap-4 rounded-control border border-solid border-control-border bg-surface p-4">
    <div className="grid gap-1">
      <h2 className="m-0 text-lg font-semibold text-foreground">{t('plugins.title')}</h2>
      <p className="m-0 text-sm text-muted-foreground">{t('plugins.description')}</p>
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={install}>
      <label className="grid min-w-48 flex-1 gap-1 text-sm text-foreground">
        {t('plugins.source')}
        <Input value={source} onChange={event => { setSource(event.currentTarget.value) }} placeholder={t('plugins.placeholder')} disabled={working} required />
      </label>
      <Button type="submit" variant="primary" disabled={working || !source.trim()}>{t('plugins.install')}</Button>
    </form>
    {plugins?.length === 0 && <p className="m-0 text-sm text-muted-foreground">{t('plugins.empty')}</p>}
    {plugins && plugins.length > 0 && <ul className="m-0 grid list-none gap-2 p-0">
      {plugins.map(plugin => <li key={plugin.name} className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-raised px-3 py-2">
        <div className="grid min-w-0 gap-1">
          <strong className="break-all text-sm text-foreground">{plugin.name}</strong>
          <span className="text-xs text-muted-foreground">{plugin.version} · {t(plugin.enabled ? 'plugins.enabled' : 'plugins.disabled')}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" disabled={working} onClick={() => { void run(plugin.enabled ? 'disable' : 'enable', plugin.name) }}>
            {t(plugin.enabled ? 'plugins.disable' : 'plugins.enable')}
          </Button>
          {plugin.canUpdate && <Button size="sm" variant="ghost" disabled={working} onClick={() => { void run('update', plugin.name) }}>
            {t('plugins.update')}
          </Button>}
          <Button size="sm" variant="outline" disabled={working} onClick={() => { void run('remove', plugin.name) }}>
            {t('plugins.remove')}
          </Button>
        </div>
      </li>)}
    </ul>}
    {working && <p role="status" className="m-0 text-sm text-muted-foreground">{t('plugins.working')}</p>}
    {notice && <p role="status" className="m-0 text-sm text-foreground">{notice}</p>}
    {error && <p role="alert" className="m-0 break-words text-sm text-foreground">{t('plugins.failed', { message: error })}</p>}
  </section>
}
