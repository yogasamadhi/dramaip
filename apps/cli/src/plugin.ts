import { Command, CommanderError } from 'commander'
import {
  DEFAULT_PROFILE_BUNDLES, initProfile, listPlugins, managePlugins, PROFILE_TEMPLATES,
  resolveProfileDir, type PluginAction, type ProfilePnpmInvocation,
} from '@dramaip/infra-app-boot'
import { INSTALL_ANCHOR } from './profile-boot.ts'

export async function runPluginCommand(args: readonly string[], packageManager?: ProfilePnpmInvocation): Promise<void> {
  const program = new Command()
    .name('dramaip plugin')
    .description('Install and manage trusted third-party packages in a DramaIP profile')
    .option('--profile <name>', 'profile to manage', 'desktop')
    .option('--accept-risk', 'allow a specific incompatible plugin version')
    .argument('<action>', 'list, add, update, enable, disable, remove, disable-all, allow-version')
    .argument('[package]', 'npm package, exact package@version, or local .tgz')
    .exitOverride()
  try {
    program.parse(args, { from: 'user' })
    const [action, spec] = program.args
    const options = program.opts<{ profile: string; acceptRisk?: boolean }>()
    const actions = new Set<string>(['add', 'update', 'remove', 'enable', 'disable', 'disable-all', 'allow-version'])
    if (action !== 'list' && (action === undefined || !actions.has(action))) throw new Error('Unknown plugin action: ' + action)
    if ((action === 'list' || action === 'disable-all') ? spec !== undefined : !spec) throw new Error('Wrong number of arguments for plugin ' + action)
    const name = options.profile.toLowerCase() === 'desktop' ? 'desktop' : options.profile
    const profileDir = resolveProfileDir(name)
    initProfile(profileDir, (Object.hasOwn(PROFILE_TEMPLATES, name) ? PROFILE_TEMPLATES[name]?.bundles : undefined) ?? DEFAULT_PROFILE_BUNDLES)
    const location = { binName: 'dramaip', profileDir, installAnchor: INSTALL_ANCHOR, cwd: process.cwd(), packageManager }
    const result = action === 'list'
      ? { plugins: listPlugins(location), restartRequired: false }
      : await managePlugins(location, action as PluginAction, spec, { acceptRisk: options.acceptRisk === true })
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
  } catch (error) {
    if (error instanceof CommanderError) process.exitCode = error.exitCode
    else {
      console.error('dramaip plugin: ' + (error instanceof Error ? error.message : String(error)))
      process.exitCode = 1
    }
  }
}
