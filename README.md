# UI Runtime for Orca

[UI Module Loader for Orca](https://github.com/tomate045/ui-module-loader-for-orca) 上で動作する共通ランタイム・名前付き UI スロット・Orca 純正準拠 UI プリミティブです。  
特定のテーマ系プラグイン（`Chat UI Enhance` 等）に依存せず、素の Orca の CSS 変数＋低詳細度 `:where(...)`＋`--uir-*` カスタム変数で構成されています。

## 前提プラグイン

- [UI Module Loader for Orca](https://github.com/tomate045/ui-module-loader-for-orca)

## インストール

- **Orca の設定画面から**: 「設定 → プラグイン → プラグインを追加」でリポジトリ URL（`https://github.com/tomate045/ui-runtime-for-orca`）を指定
- **CLI から**:

```powershell
orca plugin install https://github.com/tomate045/ui-module-loader-for-orca
orca plugin install https://github.com/tomate045/ui-runtime-for-orca
```

有効化後、Orca を 1 回再起動してください。

## 子プラグインの最小構成

### 1. `module.json`（ワーカーの `main.mjs` から `<orcaDir>/ui-module-loader/modules/<pluginKey>/` へ出力）
```json
{
  "id": "my-feature",
  "pluginKey": "tomathinn.my-feature",
  "version": "1.0.0",
  "loaderApi": 1,
  "layer": "feature",
  "priority": 50,
  "requires": { "ui-runtime": "^1.0.0" },
  "scripts": ["app.js"],
  "styles": ["app.css"],
  "rev": "<sha256-16hex>"
}
```

### 2. レンダラーモジュール（`assets/app.js`）
```js
(() => {
  if (!window.UIModuleLoader?.register) return
  let dispose = null
  window.UIModuleLoader.register({
    id: 'my-feature',
    mount(ctx) {
      const rt = ctx.runtime
      dispose = rt.slots.composerLeft({
        id: 'my-feature-btn',
        priority: 40,
        render: () => rt.ui.createToolbarButton({
          ariaLabel: 'My Action',
          onClick: async () => {
            const ok = await rt.ui.confirm({ title: '実行しますか？' })
            if (ok) rt.ui.toast({ key: 'my-done', title: '完了しました' })
          },
        }),
      })
    },
    unmount() { dispose?.(); dispose = null },
  })
})()
```

## 提供 API（`ctx.runtime` / `window.UIRuntime`）

| 名前空間 | 主な API |
|---|---|
| `orca` | `getActiveChat()`, `onChatChange(fn, { immediate })`, `getStore()`, `getReactProps(el)`, `checkHealth()` |
| `slots` | `composerLeft`, `composerRight`, `composerOverlay`, `messageActions`, `sidebarTop`, `sidebarList`, `settingsPluginPage(pluginId, opts)`, `register(name, opts)`, `refresh()`, `list()` |
| `ui` | `createToolbarButton`, `createPopoverMenu`, `openPopoverMenu`, `closePopover`, `confirm`, `prompt`, `toast`, `icon(name)`, `settings.{createRow,createSelect,createToggle}` |
| `styles` | `inject(id, cssText, { layer })`, `remove(id)`, `list()`（層順: `runtime` → `theme` → `feature` → `override`） |
| `settings` | `get(pluginKey)`, `watch(pluginKey, fn)`（設定画面表示中・フォーカス時のみ軽量同期） |
| `bus` | `on(event, fn)`, `once(event, fn)`, `off(event, fn)`, `emit(event, payload)` |
| その他 | `invoke(pluginKey, commandId, args, timeoutMs)`, `i18n.{isJa,t}`, `storage(prefix)`, `onDomChange(fn)`, `debug.inspect()` |

## マニフェスト規約・一括検証
- `orca-plugin.json` の `id` は `orca-` 始まり禁止、`contributes.events` は `[{ "on": "workspace.changed" }]` 形式を使用してください。
- ルートの `node check-all.mjs` で全プラグインのマニフェスト・構文・単体テストを一括検証できます。

## テスト

```powershell
node --test tests/runtime.test.mjs
```

## ライセンス

[MIT](LICENSE)
