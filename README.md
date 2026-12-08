# 千墨斋 · 临摹字帖

本地预览时，在项目目录运行 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`，再访问 `http://localhost:8000`。当前草稿和「我的字帖」保存在当前浏览器中。

- `dist/index.html`、`styles.css`、`app.js` 是界面和交互代码。
- `dist/fonts/` 存放网页使用的字体文件，`dist/fonts.js` 是字体列表。
- `fonts-original/` 保留原始字体文件，供本机留存。

`练字帖.html` 是当前版本的单文件离线入口，可从 Finder 双击打开。

本地源码以 `dist/` 为准。GitHub 上首次提交的版本将网页文件放在仓库根目录。若将本地目录作为长期仓库，发布路径也需要同步调整。

## 添加字体

1. 把网页字体文件放进 `dist/fonts/`。建议使用 WOFF2，也支持 TTF 或 OTF。
2. 在 `dist/fonts.js` 添加一项，填写唯一的 `id`、菜单显示的 `label`、自定义的 `family`，以及形如 `./fonts/new-font.woff2` 的 `file` 路径。
3. 刷新本地网页检查字体。同步到已部署站点时需要发布新版本。
