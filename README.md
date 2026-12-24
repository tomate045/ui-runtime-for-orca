# UI Runtime for Orca

![UI Runtime](overview.png)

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
  "pluginKey": "tomate045.my-feature",
  "version": "1.0.0",
  "loaderApi": 1,
  "layer": "feature",
  "priority": 50,
  "requires": { "ui-runtime": "^1.9.0" },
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
| `orca` | `getActiveChat()`, `onChatChange(fn, { immediate })`, `getStore()`, `chat`（モデル・権限・会話識別・入力欄の集約）, `loadHistory()`, `loadNewChat()`, `loadChatComposer(invokeWorker)`（会話の前に純正の入力欄を載せる）, `loadTabNaming()`, `loadTabCommands()`, `buildSessionOps()`, `parseRowHost()`, `workspaceKindOf()`, `findReactProps(el, pred, opts)`, `fiberPropsOf(el)`, `checkHealth()` |
| `slots` | `composerLeft`, `composerRight`, `composerOverlay`, `messageActions`, `statusBar`, `sidebarTop`, `sidebarList`, `settingsPluginPage(pluginId, opts)`, `register(name, opts)`, `refresh()`, `list()` |
| `ui` | `openContextMenu`, `usageChip`, `usageMeter`, `readUsageRows`, `readUsageDisplay`, `formatResetCountdown`, `createToolbarButton`, `createPopoverMenu`, `openPopoverMenu`, `openPopoverPanel` (任意の exit(panel) は終了時の Animation を返す。variant: `floating` / `panel` / `picker`), `closePopover`, `exitAnimation`, `dismiss`, `confirm`, `prompt`, `toast`, `icon(name)`, `settings.{createRow,createSelect,createToggle}` |
| `styles` | `inject(id, cssText, { layer })`, `remove(id)`, `list()`（層順: `runtime` → `theme` → `feature` → `override`） |
| `settings` | `get(pluginKey)`, `watch(pluginKey, fn)`, `onRefresh(fn)`（設定画面表示中・再フォーカス・再表示時に軽量同期） |
| `bus` | `on(event, fn)`, `once(event, fn)`, `off(event, fn)`, `emit(event, payload)` |
| その他 | `invoke(pluginKey, commandId, args, timeoutMs)`, `i18n.{isJa,t}`, `storage(prefix)`, `onDomChange(fn, { selector, ignore }?)`, `debug.inspect()` |

### 主な共通部品とユーティリティ

- `slots.statusBar({ id, priority, render, unmount })` は純正の使用率ボタンの直後に優先度順で配置します。ボタンがない場合はバーの末尾に配置します。解除には戻り値の関数を使用します。
- `onDomChange(fn, { selector, ignore })` は指定範囲の変更をフレームごとにまとめます。`ignore` に一致する要素内の変更は通知しません。どちらの指定も省略できます。
- `ui.usageChip({ label, percent, usedPercent, resetAt, countdown, warning, critical, classes })` はラベル・メーター・割合・残り時間をまとめた要素を返します。残量を表示する場合は警告判定用に使用率を `usedPercent` で渡します。`countdown` は `resetAt` より優先されます。`classes` で chip / label / track / value / time にクラスを追加できます。
- `ui.usageMeter({ percent, tone, className, fillClass })` はバー単体を返します。`ui.formatResetCountdown(iso)` は残り時間を短く表示します。
- `ui.readUsageRows(trigger)` は使用量ボタン内の各行について host、置換対象の sources、期間別の windows を返します。未対応の構造はスキップします。
- `ui.readUsageDisplay(trigger)` は純正の表示設定を `used` / `remaining` で返します。カスタム書式の置換は行いません。
- `ui.openContextMenu({ x, y, groups, trigger, onClose })` は画面内の座標にメニューを開きます。`groups` は項目の配列をまとめた配列です。項目には `{ label, onSelect, disabled, danger }` または独自のボタン要素を渡せます。独自ボタンは `role="menuitem"` を指定し、選択時に戻り値の `close(true)` で閉じます。`menu` と `separatorClass` で外観を変更できます。`exit(menu)` が Web Animations の `Animation` を返す場合、操作はすぐに解除し、終了またはキャンセル時に要素を取り除きます。
- `ui.toast` のアクションは Promise の完了を待ち、失敗時には再操作できます。終了アニメーションは `ui.exitAnimation` と `ui.dismiss` で共有できます。
- `settings.onRefresh(fn)` は設定画面表示中・再フォーカス時・再表示時に呼び出されます。戻り値で購読を解除します。

## 開発手順・マニフェスト規約

- 画面用コードは `src/` の機能別ファイルで管理しています。`node scripts/build.mjs` で `assets/runtime.js` を生成してください。
- チャットのモデル・権限・会話識別・入力欄の取得は `orca.chat`（`src/chat-host.mjs`）に集約しています。`chat-host.mjs` を変更した場合は親フォルダで `node tools/sync-publisher.mjs` を実行し、単独配布用のテストにも同じコードを反映してください。
- `orca-plugin.json` の `id` は `orca-` 始まり禁止、`contributes.events` は `[{ "on": "workspace.changed" }]` 形式を使用してください。
- 親フォルダの `node check-all.mjs` で全プラグインのマニフェスト・構文・単体テストを一括検証できます。

## テスト

```powershell
node --test tests/runtime.test.mjs
```

## ライセンス

[MIT](LICENSE)
