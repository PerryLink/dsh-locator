# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | 日本語 | [한국어](README-ko.md) | [हिन्दी](README-hi.md) | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC デフォルトモード対応） · Node `^24.22.3 || >=26.13.1` · クロスプラットフォーム全ディスクローカルインデックス（Windows / macOS / Linux）

## 概要

`dsh-locator` は DeepSeek Harness 向けのクロスプラットフォーム・ミリ秒級全ディスクファイル＆セッション検索プラグインです。独自のローカル Go インデックスデーモン（`indexd`）を内蔵しており、Everything や `es.exe` なしで Windows / macOS / Linux 上のファイル名検索、全文検索、DSH セッション履歴検索、Agent ツール、および Web 検索パネル（`Ctrl+Shift+F`）を提供します。

- **ファイル名から即座に特定**：永続化された全ディスクインデックスで繰り返し `glob` せずに高速ヒット。
- **本文・会話の断片から追跡**：本文 FTS と DSH セッション検索が同一ツールとエンベロープを共有。
- **完全オフライン・ゼロ外部依存**：6 プラットフォーム向けの `indexd` バイナリを同梱し、インデックスはすべてローカルに保存。

![dsh-locator 検索フロー](docs/assets/dsh-locator-flow-v5-light.svg)

## クイックスタート

DSH CLI から Web プロファイルへインストールします：

```sh
dsh plugin --profile web add dsh-locator
```

オフラインの `.tgz` パッケージからも導入できます：

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

DSH Web 起動後に `Ctrl+Shift+F` を押すか、会話で `locator_find` を呼び出して動作確認してください。詳細は [docs/install.md](docs/install.md) を参照。

## 主な機能

| 機能 | 説明 | 入口 |
| --- | --- | --- |
| ファイル名・パス検索 | Everything 風クエリ構文（拡張子・パス・正規表現・サイズ・更新日時） | `locator_find` または Web パネル |
| 本文全文検索 | コード・Markdown・PDF・DOCX 対応のローカル FTS（既定で遅延構築） | `locator_find`（`mode: 'body'`） |
| DSH セッション検索 | `sessionId` / `messageId` / `eventRef` 付きでローカル履歴を検索 | `locator_find`、`locator_read` |
| スニペット読取・引用 | 行範囲指定の本文取得と安定した引用ハンドル生成 | `locator_read`、`locator_resolve`、`locator_cite` |
| Web オーバーレイ検索 | 全体検索 `Ctrl+Shift+F` とセッション内検索 `Ctrl+F` | DSH Web `shell.overlay` |
| 独立 CLI / MCP サーバー | ターミナルや外部 MCP クライアントから同一インデックスを利用 | `dsh-locator`、`dsh-locator-mcp` |

## 動作の仕組み

`dsh-locator` は TypeScript/Node シェルと事前ビルド済み Go エンジン `indexd`（`linux/win32/darwin` × `x64/arm64`）で構成されます。起動時に `indexd` を立ち上げ、`roots` 配下の永続ファイル名インデックスと遅延本文インデックスを構築し、各 OS のファイル監視（`inotify`、`FSEvents`、Windows 監視およびオプション `USN`）で増分更新します。

![dsh-locator アーキテクチャ](docs/assets/architecture.svg)

全ツールと同一オリジン HTTP ルートは `apiVersion 2026-11` エンベロープを採用し、既定ではコンパクトな読み取り専用ツール面のみ公開します。ベンチマークは [docs/performance.md](docs/performance.md) を参照。

## コマンド・ツール・UI

- **常駐読み取りツール**：`locator_find`、`locator_read`、`locator_status`。
- **遅延ロード読み取りツール**：`locator_resolve`、`locator_cite`。
- **任意の管理・旧互換ツール**：`enableAdminTools: true` で管理ツール、`legacyTools: true` で旧ツール名を有効化（[docs/agent.md](docs/agent.md)）。
- **Web ショートカットとルート**：`Ctrl+Shift+F`、`Ctrl+F`、`POST /dsh-locator/v1/find`、`/read`、`/status`。
- **CLI と MCP**：`dsh-locator`、`dsh-locator-mcp --api=2026-11`（[docs/cli-mcp.md](docs/cli-mcp.md)）。

## 設定

主な設定キー（全一覧は [docs/config.md](docs/config.md)）：

| キー | 既定値 | 説明 |
| --- | --- | --- |
| `roots` | `$HOME` | インデックス対象のルートディレクトリ一覧 |
| `contentIndex` | `true` | 本文全文インデックスを有効化 |
| `contentLazy` | `true` | 本文インデックスをオンデマンドで遅延構築 |
| `contentMaxTotalBytes` | `1600000000` | 本文インデックスの総バイト上限（約 1.6 GB） |
| `contentMaxFiles` | `200000` | 本文インデックスの最大ファイル数 |
| `contentMaxSessions` | `1000` | インデックス対象の DSH セッション上限 |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | 3 段階の隔離ルール（`notReadable` は `scope-denied` を強制） |
| `stateDir` | OS キャッシュ領域 | インデックスおよび状態の保存先 |
| `resourcePreset` | `'balanced'` | リソース使用プリセット |
| `windowsUsn` | `false` | Windows で NTFS USN ジャーナル高速化を有効化 |
| `enableAdminTools` | `false` | 管理・診断ツールの登録 |
| `legacyTools` | `false` | 旧互換ツール名の登録 |

## セキュリティ境界・権限・既知の制限

- **完全ローカル動作**：ファイル送信やテレメトリなし。POSIX 環境では `stateDir` 権限を `0700` / `0600` に制限。
- **パス・シンボリックリンク保護**：`realpath`、`O_NOFOLLOW`、inode/device 検証を実施し、`notReadable` は常に `scope-denied`。
- **任意の URL 鮮度チェック**：既定オフ。有効時は SSRF 保護を適用。
- **既知の制限**：画像の OCR は既定オフ、WSL の `/mnt/c` では変更通知が欠落する場合があり、Linux は `inotify` 上限の影響を受けます。

## 互換性

- **DeepSeek Harness**：`>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 対応）。
- **Node.js**：`^24.22.3 || >=26.13.1`。
- **OS / アーキテクチャ**：Windows / macOS / Linux（`x64`・`arm64`、`indexd` 同梱）。
- アップグレード情報は [docs/upgrade.md](docs/upgrade.md) を参照。

## 拡張と高度な使い方

- `dsh-locator-mcp --api=2026-11` で外部 MCP クライアントにローカルインデックスを公開（[docs/cli-mcp.md](docs/cli-mcp.md)）。
- `pnpm run doctor` で環境診断、`pnpm run eval:ai` で検索精度評価を実行可能。
- 大規模リポジトリでは `resourcePreset`、`contentMaxTotalBytes`、`notIndexed` で最適化（[docs/performance.md](docs/performance.md)）。

## FAQ

- **Everything や `es.exe` は必要ですか？** 不要です。クロスプラットフォームの Go エンジン `indexd` を内蔵しています。
- **既定で 5 ツールしか見えないのはなぜですか？** コンテキスト消費を抑えるためです。旧名が必要な場合は `legacyTools: true` を設定してください。
- **監視やクォータの問題はどう調査しますか？** `locator_status` または `pnpm run doctor` を実行し、[docs/troubleshooting.md](docs/troubleshooting.md) を参照してください。

## エコシステムと相互運用性

PerryLink DSH プラグイン群の一部として、文書抽出・引用検証・ナレッジベース同期プラグインと連携し、高速なファイル発見とスニペット読み取りを担います。

## 開発とライセンス

```sh
pnpm install
pnpm run check
```

ライセンスは [Apache-2.0](LICENSE) です。コミュニティプラグインであり DeepSeek 公式とは無関係です。
