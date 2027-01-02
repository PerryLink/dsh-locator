# Locator 全盘文件与会话搜索（dsh-locator）

面向 DeepSeek Harness 的跨平台全盘毫秒级文件与历史会话检索引擎插件：自带 6 平台预编译本地 Go 索引守护进程 `indexd`，无需安装 Everything 或 `es.exe`，即可在 Windows、macOS、Linux 上提供统一的文件名搜索、正文全文搜索、DSH 历史会话溯源、Agent 读工具组以及 `Ctrl+Shift+F` Web 搜索浮层。

## 一键安装

```sh
dsh plugin --profile web add dsh-locator
```

## 核心能力

- **毫秒级文件名与路径检索**：支持类 Everything 查询语法（后缀、路径、正则、大小、修改时间），通过 `locator_find` 或 `Ctrl+Shift+F` 浮层即时命中。
- **本地懒加载正文 FTS 检索**：覆盖代码、Markdown、PDF、DOCX 等文档正文，默认按需懒建索引以降低冷启动资源占用。
- **DSH 历史会话溯源**：与文件检索共用同一套 `locator_find` / `locator_read` 契约，命中后附带 `sessionId`、`messageId`、`eventRef` 定位回原始对话。
- **最小只读工具面与独立 CLI / MCP**：默认仅注册 3 个常驻只读工具（`locator_find`、`locator_read`、`locator_status`）与 2 个延迟加载读工具（`locator_resolve`、`locator_cite`），同时提供独立 `dsh-locator` CLI 与 `dsh-locator-mcp` 本地 MCP 服务。

## 安全与兼容边界

- 纯本地离线索引与检索，不上传文件内容，无遥测上报；`notIndexed` / `notSearchable` / `notReadable` 三级隔离保护敏感目录。
- 声明能力：`tools:register`、`fs:read`。
- 兼容 DeepSeek Harness `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`（含 `0.4.1-alpha.1` PTC 默认模式）与 Node `^24.22.3 || >=26.13.1`，采用 Apache-2.0 许可证。
- 社区插件，与 DeepSeek 官方无关。
