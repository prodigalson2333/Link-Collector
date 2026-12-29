# GitHub 发布指南 / GitHub publishing

## 第一次发布

1. 在 GitHub 新建公开仓库，命名 Link-Collector。建议创建空仓库，不要额外初始化 README 或许可证（本项目已包含）。
2. 解压 GitHub 源码包，打开 Link-Collector-GitHub 文件夹，确保包含隐藏目录 .github；不要只上传普通可见文件。
3. 检查 LICENSE 的版权人是否符合你的发布意愿。当前为 Link Collector contributors，可在首次发布前改为你的姓名或组织。
4. 在此文件夹打开 Git Bash 或 PowerShell（先安装 Git for Windows），执行：

```bash
git init
git add .
git commit -m "Prepare Link Collector v1.0.2 for GitHub"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/Link-Collector.git
git push -u origin main
```

替换 YOUR_USERNAME。GitHub 需要你登录或通过凭证管理器授权；不要把 Token 写入代码。若已有仓库和历史，请在其本地 clone 内合并这些文件，不要重新初始化或强制推送。

## 自动发布 v1.0.2

确保 GitHub 仓库允许 Actions（Settings > Actions > General），在 Actions 中先查看检查是否通过。然后：

```bash
git tag -a v1.0.2 -m "Link Collector v1.0.2"
git push origin v1.0.2
```

工作流将校验标签与 manifest.json 版本一致，运行测试，生成 ZIP 和 SHA-256 文件，并通过内置 GITHUB_TOKEN 发布 GitHub Release。无需创建个人访问 Token。仓库/组织策略须允许工作流使用 contents: write 权限；若发布被拒，请检查 Actions 设置和组织策略。

在 Actions 页面查看日志；运行成功后在 Releases 页面下载资产。GitHub 自动附加的 Source code (zip) 是源码快照，推荐普通用户下载独立的 LinkCollector_v*.zip。

将初次发布的 Releases 中的 ZIP 用于安装。若已经手动创建了同名 Release，工作流不会覆盖它，应先确认现有发布是否正确。

## 后续版本

1. 修改代码，同时更新 manifest.json 中的 version 和 CHANGELOG.md；更新使用说明或 README 中过时的文字。
2. 在本地运行 node --test tests/core.test.cjs、node tests/worker.test.cjs 和 python3 scripts/package.py（Windows 也可用 py -3）。
3. 提交、推送，创建与 manifest version 一致的新标签（例如 v1.0.3）。
4. 推送这一标签；Actions 自动构建并发布。不要重复使用已有标签。

## English

Create an empty GitHub repository. Push the contents of this folder (including .github) to its main branch. Review the copyright holder in LICENSE before publishing. Verify the checks workflow, then create and push a tag matching the manifest version, e.g. v1.0.2. The tag-triggered job uses the repository GITHUB_TOKEN with contents: write to create a release containing the installation ZIP and its SHA-256 checksum. No personal access token is needed for the workflow. Existing releases are not overwritten.
