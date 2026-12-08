/** Profile package operations shared by the Desktop settings panel and CLI. */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, renameSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import semver from 'semver'
import { withFileLock, writeFileAtomic } from '@dramaip/infra-atomic-write'
import { loadOverlayPatches } from './index.ts'
import type { ProfilePnpmInvocation } from './profile-context.ts'
import { bundlePatchPaths, readProfileManifest } from './profile.ts'
import { readProfileVersionExemptions, setProfileVersionExemption } from './profile-compatibility.ts'
import { evaluatePluginCompatibility, getDramaipRuntimeVersion, pluginCompatibilityWarning } from './plugin-compatibility.ts'
import type { PluginOperationResult, PluginStatus } from './plugin-types.ts'
import {
  readProfilePlugins, reconcileProfilePlugins, type ProfilePluginLocation,
} from './profile-plugins.ts'
import type { ProfileManifest } from './profile.ts'

const packageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u
const registrySpec = /^((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)(?:@([a-zA-Z0-9][a-zA-Z0-9._+-]*|[~^][0-9][a-zA-Z0-9._+-]*))?$/u
const run = promisify(execFile)
const manifestName = 'package.json'
const lockName = 'pnpm-lock.yaml'
const workspaceName = 'pnpm-workspace.yaml'

export type PluginAction = 'add' | 'update' | 'remove' | 'enable' | 'disable' | 'disable-all' | 'allow-version'
type Location = ProfilePluginLocation & {
  cwd: string
  packageManager?: ProfilePnpmInvocation | undefined
}

export function listPlugins(location: ProfilePluginLocation): PluginStatus[] {
  const { dependencies, manifest } = readProfilePlugins(location)
  return dependencies.map(({ name, version, enabled }) => ({
    name, version, enabled, canUpdate: registrySpec.test(name + '@' + manifest.dependencies?.[name]),
  }))
}

function checkName(value: string): string {
  if (!packageName.test(value) || value.startsWith('@dramaip/') || value.startsWith('@deepseek-ai/')) {
    throw new Error('Choose a third-party npm package name outside the reserved DramaIP and Cordis scopes.')
  }
  return value
}

function pnpmInvocation(): ProfilePnpmInvocation {
  const entry = createRequire(import.meta.url).resolve('pnpm')
  return { command: process.execPath, args: [join(dirname(entry), 'bin', 'pnpm.mjs')], env: {} }
}

async function runPnpm(dir: string, packageManager: ProfilePnpmInvocation | undefined, args: string[]): Promise<void> {
  const invocation = packageManager ?? pnpmInvocation()
  try {
    await run(invocation.command, [...invocation.args, ...args, '--ignore-scripts', '--reporter=silent'], {
      cwd: dir,
      env: { ...process.env, ...invocation.env, COREPACK_ENABLE_PROJECT_SPEC: '0', CI: 'true' },
      timeout: 120_000,
      windowsHide: true,
    })
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    throw new Error('pnpm could not complete the plugin operation' + (code === undefined ? '.' : ' (' + code + ').'))
  }
}

async function installSpec(location: Location, input: string): Promise<string> {
  const match = registrySpec.exec(input)
  if (match && extname(input) !== '.tgz') {
    checkName(match[1]!)
    return input
  }
  if (extname(input).toLowerCase() !== '.tgz') {
    throw new Error('Enter an npm package name, name@version, or a local .tgz path.')
  }
  const source = resolve(location.cwd, input.replace(/^file:/u, ''))
  const content = await readFile(source)
  const archive = createHash('sha256').update(content).digest('hex') + '.tgz'
  const path = join(location.profileDir, 'plugin-archives', archive)
  await writeFileAtomic(path, content, { mode: 0o600, dirMode: 0o700 })
  return path
}

function validateInstalled(location: Location, name: string): void {
  checkName(name)
  const directory = join(location.profileDir, 'node_modules', name)
  const manifest = readProfileManifest(location.binName, directory)
  if (manifest.name !== name || typeof manifest.version !== 'string' || !semver.valid(manifest.version)) {
    throw new Error('Plugin package has invalid name or version metadata.')
  }
  const declaration = manifest.dramaip?.bundle
  if (declaration?.patch === undefined) throw new Error(name + ' does not declare dramaip.bundle.patch.')
  const issue = evaluatePluginCompatibility(manifest, readProfileVersionExemptions(location.profileDir))
  if (issue && !issue.exempted) throw new Error(pluginCompatibilityWarning(issue))
  for (const patch of bundlePatchPaths(directory, declaration)) loadOverlayPatches(location.binName, patch)
}

async function copyIfPresent(from: string, to: string): Promise<void> {
  if (existsSync(from)) await copyFile(from, to)
}

class PluginRollbackError extends AggregateError {}

/** Only publish the manifest after its locked dependency tree is ready. */
async function commitStage(profile: string, stage: string): Promise<void> {
  const backup = join(stage, '.previous')
  await mkdir(backup)
  const originals: string[] = []
  const moved: string[] = []
  try {
    for (const name of ['node_modules', lockName]) {
      const target = join(profile, name)
      if (existsSync(target)) {
        renameSync(target, join(backup, name))
        originals.push(name)
      }
      if (existsSync(join(stage, name))) {
        renameSync(join(stage, name), target)
        moved.push(name)
      }
    }
    await writeFileAtomic(join(profile, manifestName), await readFile(join(stage, manifestName)), { mode: 0o600 })
  } catch (error) {
    try {
      for (const name of moved.reverse()) renameSync(join(profile, name), join(stage, name))
      for (const name of originals.reverse()) renameSync(join(backup, name), join(profile, name))
    } catch (rollback) {
      throw new PluginRollbackError([error, rollback], 'Plugin rollback needs recovery. Previous dependency tree: ' + backup)
    }
    throw error
  }
}

async function writeBundles(dir: string, manifest: ProfileManifest, bundles: readonly string[]): Promise<void> {
  const next = { ...manifest, dramaip: { ...manifest.dramaip, profile: { ...manifest.dramaip?.profile, bundles } } }
  await writeFileAtomic(join(dir, manifestName), JSON.stringify(next, null, 2) + '\n', { mode: 0o600 })
}

async function packageChange(
  location: Location, action: 'add' | 'update' | 'remove', input: string, recomposeBeforeRemoval?: () => Promise<void>,
): Promise<void> {
  const profile = location.profileDir
  const stage = await mkdtemp(join(dirname(profile), '.dramaip-plugins-'))
  const staged = { ...location, profileDir: stage }
  let preserveStage = false
  let previousManifest: Buffer | undefined
  try {
    for (const name of [manifestName, lockName, workspaceName, '.npmrc', 'compatibility.json']) {
      await copyIfPresent(join(profile, name), join(stage, name))
    }
    const before = readProfilePlugins(location)
    const name = action === 'add' ? undefined : checkName(input)
    if (name && !before.dependencies.some(entry => entry.name === name)) throw new Error('Plugin is not installed: ' + name)
    if (action === 'update' && name && !registrySpec.test(name + '@' + before.manifest.dependencies?.[name])) {
      throw new Error('Install a new .tgz to update a locally installed plugin.')
    }
    if (action === 'remove') {
      const manifest = readProfileManifest(staged.binName, stage)
      const dependencies = { ...manifest.dependencies }
      delete dependencies[name!]
      await writeFile(join(stage, manifestName), JSON.stringify({ ...manifest, dependencies }, null, 2) + '\n')
      await runPnpm(stage, location.packageManager, ['install', '--no-frozen-lockfile'])
    } else {
      const spec = name ? name + '@latest' : await installSpec(location, input)
      await runPnpm(stage, location.packageManager, ['add', '--save-exact', spec])
      const after = readProfilePlugins(staged)
      const selected = name ?? (extname(spec).toLowerCase() === '.tgz'
        ? Object.entries(after.manifest.dependencies ?? {}).find(([, value]) => value.endsWith('/' + basename(spec)))?.[0]
        : registrySpec.exec(spec)?.[1])
      if (!selected) throw new Error('The installed plugin package could not be identified.')
      validateInstalled(staged, selected)
    }
    reconcileProfilePlugins({ ...staged, before, preserveDisabled: true })
    if (action === 'remove' && name && recomposeBeforeRemoval) {
      const bundles = before.manifest.dramaip?.profile?.bundles ?? []
      // Dispose the live entry before removing the code and its resolution anchor.
      if (bundles.includes(name)) {
        previousManifest = await readFile(join(profile, manifestName))
        await writeBundles(profile, before.manifest, bundles.filter(entry => entry !== name))
        await recomposeBeforeRemoval()
      }
    }
    await commitStage(profile, stage)
  } catch (error) {
    preserveStage = error instanceof PluginRollbackError
    if (previousManifest && !preserveStage) {
      await writeFileAtomic(join(profile, manifestName), previousManifest, { mode: 0o600 })
      await recomposeBeforeRemoval?.()
    }
    throw error
  } finally {
    if (!preserveStage) await rm(stage, { recursive: true, force: true }).catch(() => {})
  }
}

/** Update one profile. Installation scripts are disabled; explicit activation loads trusted code. */
export async function managePlugins(
  location: Location, action: PluginAction, raw = '',
  options: { acceptRisk?: boolean; recomposeBeforeRemoval?: () => Promise<void> } = {},
): Promise<PluginOperationResult> {
  const input = raw.trim()
  let restartRequired = false
  await withFileLock(join(location.profileDir, 'plugins.transaction'), async () => {
    if (action === 'add' || action === 'remove' || action === 'update') {
      await packageChange(location, action, input, options.recomposeBeforeRemoval)
      restartRequired = true
      return
    }
    if (action === 'allow-version') {
      const match = registrySpec.exec(input)
      if (!match || !semver.valid(match[2] ?? '')) throw new Error('Enter an exact package@version.')
      const exact = checkName(match[1]!) + '@' + match[2]
      await setProfileVersionExemption(location.profileDir, exact, getDramaipRuntimeVersion(), true, options.acceptRisk === true)
      restartRequired = true
      return
    }
    const { dependencies, manifest } = readProfilePlugins(location)
    const bundles = manifest.dramaip?.profile?.bundles ?? []
    const name = action === 'disable-all' ? undefined : checkName(input)
    const plugin = dependencies.find(entry => entry.name === name)
    if (name !== undefined && plugin === undefined) throw new Error('Plugin is not installed: ' + name)
    if (action === 'enable' && name) validateInstalled(location, name)
    const disable = name === undefined ? new Set(dependencies.map(entry => entry.name)) : new Set([name])
    const next = action === 'enable' ? [...new Set([...bundles, name!])] : bundles.filter(entry => !disable.has(entry))
    if (next.length !== bundles.length || next.some((entry, index) => entry !== bundles[index])) {
      await writeBundles(location.profileDir, manifest, next)
      restartRequired = true
    }
  }, { waitMs: 125_000 })
  return { plugins: listPlugins(location), restartRequired }
}
