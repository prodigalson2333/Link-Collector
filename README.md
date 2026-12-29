[README.md](https://github.com/user-attachments/files/36970336/README.md)
<p align="center">
  <img src="icons/icon-256.png" width="100" height="100" alt="Link Collector logo">
</p>

<h1 align="center">Link Collector</h1>

<p align="center">一键收集 Magnet / ED2K 链接 · Collect links into a local TXT file</p>

<p align="center">
  <a href="#中文">简体中文</a> · <a href="#english">English</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="LICENSE">MIT License</a>
</p>

## 中文

Link Collector 是一个轻量级 Chrome Manifest V3 扩展。在自己指定并授权的网站上，通过可自由拖动的悬浮按钮，将当前页面中的 Magnet（磁力）和 ED2K 链接追加到本地 TXT 文件。无需服务器、Python 或额外运行时依赖。

### 功能

- 网站白名单：仅在授权网站运行，自动覆盖主机及其所有下级子域名。
- 悬浮按钮：点击抓取、按住拖动，按主机分别记忆位置，支持重置和窗口边界保护。
- 抓取链接：识别页面超链接、纯文本、支持的表单字段及开放 Shadow DOM 中的 Magnet / ED2K。
- 本地写入：选择或新建 UTF-8 TXT 文件，每条一行，保留原内容。
- 去重：默认跳过文件中完全相同的链接，可关闭；同一轮收集仍合并重复链接。
- 隐私：初始化时没有网站或文件授权，不上传数据、不发起网络请求。

### 安装（桌面 Chrome 121+）

1. 在本仓库右侧 **Releases** 下载最新的 LinkCollector_v*.zip 安装包。
2. 解压 ZIP（请保留该目录）。
3. 打开 Chrome 地址栏中的 `chrome://extensions/`，启用 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择包含 `manifest.json` 的 LinkCollector 文件夹。
5. 也可以下载/克隆本仓库源代码，直接加载仓库根目录。

### 使用

1. 点击 Chrome 扩展图标进入设置。
2. 输入主域名，例如 `example.com`，点击添加并授权。它会覆盖 `www.example.com` 和 `a.b.example.com`，不会覆盖 `otherexample.com`。如果添加 `www.example.com`，只授权该主机及其下级子域名；IP/localhost 按精确主机匹配。
3. 选择已有 TXT 或新建 TXT。浏览器可能弹出文件读写授权。
4. 打开/刷新目标网页：单击蓝色按钮抓取链接，拖动则只调整位置。
5. 文件权限失效时，打开设置并重新授权，然后返回页面再次抓取。

升级：用新版覆盖原来的扩展目录，再在 Chrome 扩展管理页点击重新加载；不要先卸载，以便保留设置。旧版权限升级时可能需要重新授权网站及文件。

### 权限与限制

| 权限 | 原因 |
|---|---|
| storage | 记录白名单、抓取设置和各主机按钮位置 |
| scripting | 向授权的网站动态注入脚本 |
| optional_host_permissions | 按需申请 HTTP / HTTPS 网站及子域名访问权限 |
| File System Access API | 用户选择 TXT 后，在授权范围内读取并追加内容 |

文件需使用 UTF-8 编码；Chrome 可能要求重新授予文件访问权限。扩展不访问 iframe、封闭 Shadow DOM、未加载的数据、限制注入的浏览器内部页面或无痕页面。不自动下载文件或翻页。当前已完成语法检查和模拟逻辑测试，尚未完成真实 Chrome 文件选择及权限弹窗的完整端到端验证。仅用于你有权访问和处理的链接。

更详细的中文说明见 [使用说明](使用说明.txt)。

## English

Link Collector is a lightweight Chrome Manifest V3 extension that collects Magnet and ED2K links from websites you explicitly authorize, then appends them to a local TXT file with a draggable floating button. No server or extra runtime is required. The extension settings UI currently uses Simplified Chinese.

### Features

- Website allowlist with automatic subdomain coverage.
- Draggable floating button: click to collect, drag to reposition; saved separately per hostname.
- Collect Magnet and ED2K links in hyperlinks, visible text, supported form fields and open shadow DOM.
- Append to a chosen UTF-8 text file, one link per line, keeping existing content.
- Optional exact-text deduplication against existing lines; same-batch duplicates are always merged.
- Local processing only; no data uploads, telemetry or network requests.

### Install (desktop Chrome 121+)

1. Download the latest LinkCollector_v*.zip asset from this repository's **Releases**.
2. Extract it to a permanent folder.
3. Open `chrome://extensions/` and enable **Developer mode**.
4. Click **Load unpacked** and select the LinkCollector folder containing `manifest.json`.
5. Alternatively, clone/download the repository and load its root folder directly.

### Usage

1. Click the extension toolbar icon to open settings.
2. Add and authorize a domain under 网站白名单 (website allowlist). Adding `example.com` includes its descendants, such as `www.example.com`, but not unrelated lookalikes. Adding a subdomain does not grant its parent domain. IP addresses and localhost use exact matching.
3. Under 本地 TXT 文件 (local TXT file), choose an existing file or create a new one.
4. Visit or reload an authorized website. Click the floating 抓取链接 button (collect links), or drag it to reposition.
5. If file access expires, reopen settings, reauthorize access, and retry collection.

To update, replace the contents of your existing extension directory and click Reload in Chrome's extensions page. Do not uninstall first if you want to retain settings.

### Permissions and limitations

The extension uses storage for preferences, scripting for authorized page injection, optional HTTP/HTTPS host permissions for the allowlist, and the File System Access API for the user-selected file. No all-sites access is granted by default.

Only UTF-8 files are supported. Chrome may require renewed permission, particularly after restarting. The collector does not traverse iframes or closed shadow roots, fetch unloaded data, paginate, open collected links, or work on restricted browser pages or in incognito mode. Syntax and simulated logic tests have passed; real Chrome file picker and permission-dialog end-to-end verification is pending. Use only with links you are authorized to access and handle.

## Development / 开发与发布

Repository root is the unpacked extension. No npm dependencies are needed for development.

```bash
node --test tests/core.test.cjs
node tests/worker.test.cjs
python3 scripts/package.py
```

The packaging script creates a clean installation ZIP and a SHA-256 checksum under `dist/`. The GitHub Actions workflow validates pull requests and branch pushes. Pushing a version tag such as `v1.0.2` (matching manifest.json) runs checks and publishes the installation ZIP and checksum to GitHub Releases. See [release instructions](PUBLISH.md).

Bug reports and feature requests can be submitted using the repository's Issues templates. Please redact personal links, local paths and other private information.

## License

[MIT](LICENSE)
