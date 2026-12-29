# Changelog / 更新日志

## [1.0.2] — 2026-12-29
- Added original project logo and Chrome extension icons. / 新增项目 Logo 和 Chrome 插件图标。
- Added bilingual README, MIT license and GitHub issue templates. / 增加双语 README、MIT 许可证和 Issue 模板。
- Added automated packaging, checksums, checks and tag-based GitHub Releases. / 新增自动打包、校验值、测试和按版本标签发布流程。
- Existing collection and file-writing behavior is unchanged. / 原有抓取和写入逻辑保持不变。

## [1.0.1] — 2026-12-29
- Request HTTP and HTTPS host permissions separately to align with the manifest. / 修正网站授权申请格式。
- Automatically include subdomains using hostname boundary checks. / 白名单自动包含子域名并防止相似域名误匹配。

## [1.0.0] — 2026-12-29
- Initial Chrome Manifest V3 implementation. / 首个版本。
- Draggable collector, site allowlist, Magnet/ED2K extraction, UTF-8 text append, deduplication and persistent settings. / 实现可拖动按钮、网站白名单、链接抓取、追加写入、去重及持久化设置。
