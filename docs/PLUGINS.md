# DramaIP 第三方插件

在桌面端或本地 Web 的 **设置 → 插件** 输入 npm 包名、包名加版本或本地 .tgz 的绝对路径，选择安装。已安装插件可以启用、停用和卸载。通过 npm 安装的插件可以在原处更新，本地包可通过安装新版 .tgz 更新。

插件以当前用户权限运行。应用在暂存目录安装依赖、校验版本和组合包声明，再提交到当前 Profile。包管理器关闭安装脚本。界面会报告需要重启的操作。

## 命令行

在源码工作区运行以下命令。Web、桌面与自定义 Profile 各自管理插件。

```sh
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop list
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop add /absolute/path/author-plugin-1.0.0.tgz
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop disable author-plugin
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop enable author-plugin
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop update author-plugin
pnpm --filter @dramaip/cli run dramaip plugin --profile desktop remove author-plugin
```

如果桌面端启动失败，可以在恢复窗口选择**停用第三方插件并重启**，或者在关闭应用后运行 `plugin --profile desktop disable-all`。包与插件数据仍保存在 Profile 中。组合包可以在设置中重新启用。

## 打包

宿主通过 `dramaip.bundle.patch` 读取包内组合包声明。使用 `engines.dramaip` 申明所支持的宿主版本。插件宿主入口由 Cordis 加载，配置中的相对路径基于对应 patch 文件。

```json
{
  "name": "author-plugin",
  "version": "1.0.0",
  "type": "module",
  "engines": { "dramaip": "3.0.0-alpha.3" },
  "exports": {
    ".": "./host.js",
    "./client": "./client.js",
    "./package.json": "./package.json"
  },
  "dramaip": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "platform": "web" }
  }
}
```

```yaml
- insert:
    - id: author-plugin
      name: author-plugin
```

最小 Host 入口 `host.js` 可导出 `export function apply() {}`。纯 Host 插件可省略 `./client` 导出与 `dramaip.client`。有界面的插件以 `window.__ModuleLoader__.load({ id, factory })` 注册客户端构建产物。`id` 使用 npm 包名，`factory` 返回 Cordis 插件导出。用宿主提供的 `react` 或 `react/jsx-runtime` 渲染，通过 `settings.section` 等 Slot 注册界面。

在发布插件时编译 Tailwind，限制扫描范围到插件源码，省略 Preflight，并使用插件专有前缀。把生成的 CSS 放入客户端包，由客户端工厂插入 `<style>`，或通过 Cordis effect 绑定到插件生命周期。可以引用宿主公开的语义变量，例如 `--dsw-alias-label-primary` 和 `--dsw-alias-bg-layer-1`。

在打包目录运行 `pnpm pack`，然后用独立 Profile 安装生成的 .tgz，验收 Host 激活、界面和样式。填写准确的宿主版本范围后即可通过 npm 分发。
