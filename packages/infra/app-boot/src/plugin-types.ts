export interface PluginStatus {
  name: string
  version: string
  enabled: boolean
  canUpdate: boolean
}
export interface PluginOperationResult {
  plugins: PluginStatus[]
  restartRequired: boolean
}
