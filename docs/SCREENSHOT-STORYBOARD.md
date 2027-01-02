# Screenshot Storyboard — dsh-locator

本文件规划 `dsh-locator` 在官方插件市场与 11 语 README 中的视觉资产分镜，当前既有视觉资产均保留不动：
- `docs/assets/dsh-locator-flow-v5-light.svg`（检索流程图）
- `docs/assets/architecture.svg`（引擎与壳层架构图）
- `docs/social-preview.png`（社交预览图）

## 后续补拍分镜清单（1440×900，脱敏数据）

1. **Shot 1 — `Ctrl+Shift+F` 全盘与正文搜索浮层**：展示 Web 端快捷键唤出的搜索浮层，包含文件名与 Content 范围切换、毫秒级命中列表与右侧片段预览（使用脱敏示例工作区路径）。
2. **Shot 2 — Agent 工具精确检索与引用**：展示对话中调用 `locator_find` + `locator_read` 定位跨目录文件与历史会话片段，并返回带行号与 `eventRef` 的结构化引用。
3. **Shot 3 — 索引状态与三级隔离配置**：展示 `locator_status` 返回的根目录、索引体量、健康状态，以及 `notIndexed` / `notSearchable` / `notReadable` 配置项视图。
