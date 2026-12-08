import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { DESKTOP_ROOT, runToExit } from './web-harness.ts'

const pkgRequire = createRequire(join(DESKTOP_ROOT, 'packages/infra/app-boot/package.json'))
const pnpmBin = join(dirname(pkgRequire.resolve('pnpm')), 'bin', 'pnpm.mjs')
const name = 'dramaip-install-test-plugin'

function tarball(directory: string, version: string, supported: string): string {
  const source = join(directory, version)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name, version, type: 'module', engines: { dramaip: supported },
    scripts: { postinstall: 'node -e "process.exit(31)"' },
    dramaip: { bundle: { patch: './patch.yml' } },
  }))
  writeFileSync(join(source, 'patch.yml'), '- insert:\n    - id: installed-test-plugin\n      name: "./host.js"\n')
  writeFileSync(join(source, 'host.js'), 'export function apply() {}')
  const packed = spawnSync(process.execPath, [pnpmBin, 'pack', '--pack-destination', directory], { cwd: source, encoding: 'utf8' })
  expect(packed.status, packed.stderr).toBe(0)
  return join(directory, name + '-' + version + '.tgz')
}

it('installs, activates and removes a packaged plugin and retains the old version after a rejected update', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dramaip-plugin-install-'))
  const home = join(root, 'home')
  const plugin = (...args: string[]) => runToExit(home, ['plugin', '--profile', 'web', ...args])
  const profile = join(home, 'profiles/web')
  try {
    const version = JSON.parse(readFileSync(join(DESKTOP_ROOT, 'package.json'), 'utf8')).version as string
    const first = tarball(root, '1.0.0', version)
    const rejected = tarball(root, '2.0.0', '=99.0.0')
    const installed = await plugin('add', first)
    expect(installed.code, installed.output).toBe(0)
    expect(JSON.parse(installed.output).plugins).toMatchObject([{ name, version: '1.0.0', enabled: true }])
    const committedLock = readFileSync(join(profile, 'pnpm-lock.yaml'), 'utf8')

    const failed = await plugin('add', rejected)
    expect(failed.code).toBe(1)
    expect(failed.output).toContain('incompatible')
    expect(readFileSync(join(profile, 'pnpm-lock.yaml'), 'utf8')).toBe(committedLock)
    expect(JSON.parse((await plugin('list')).output).plugins).toMatchObject([{ name, version: '1.0.0', enabled: true }])

    expect((await runToExit(home, ['--profile', 'web', '--dump-config'])).output).toContain('installed-test-plugin')
    expect(JSON.parse((await plugin('disable', name)).output).plugins).toMatchObject([{ name, enabled: false }])
    expect((await runToExit(home, ['--profile', 'web', '--dump-config'])).output).not.toContain('installed-test-plugin')
    expect(JSON.parse((await plugin('enable', name)).output).plugins).toMatchObject([{ name, enabled: true }])
    expect(JSON.parse((await plugin('remove', name)).output).plugins).toEqual([])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 45_000)
