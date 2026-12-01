# Open-Prompted Anime Tools (OPAT)

OpenToonz コミュニティメンバーが AI を使って開発した、アニメ制作に役立つ小規模な Web アプリケーション集です。
A collection of small, AI-generated web applications for anime production, built by the OpenToonz community.

- 公開ページ / Site: https://opentoonz.github.io/ai_tools/
- アプリの追加方法 / How to contribute: [CONTRIBUTING.md](./CONTRIBUTING.md)

## 構成 / Layout

```text
index.html          ポータル本体 (アプリ一覧・Information パネル)
apps/<app_id>/      各アプリ (index.html + meta.json)
apps/apps-index.js  meta.json から自動生成されるインデックス (リポジトリには入れない)
scripts/build-index.js  手元でポータルを見るときに apps/apps-index.js を作るスクリプト (node scripts/build-index.js)
scripts/build-site.mjs  公開するファイルを集めるスクリプト (公開のワークフローが使う)
scripts/opat-check.mjs  アプリの検査と CSP の挿入を行うツール (node scripts/opat-check.mjs)
scripts/cdn-libraries.json  アプリが CDN から読み込めるライブラリの登録表
```

`main` に push すると、GitHub Actions が検査を行い、`apps/apps-index.js` を作って、ポータル（`index.html`、`info.svg`）と各アプリのフォルダだけを公開します。手元でポータルを見るときは、`node scripts/build-index.js` を実行してから `index.html` を開いてください。

## ライセンス / License

- **ポータル本体**（`index.html`、`scripts/`、ルート直下のファイル）は New BSD License (BSD 3-Clause) で公開しています。詳細は [LICENSE](./LICENSE) を参照してください。
- **各アプリ**（`apps/<app_id>/`）のライセンスは各アプリで規定されます。特に明記がない場合、AI生成部分は著作権を主張せず、人間が手直しした部分は 0BSD、プロンプトは `meta.json` の `promptLicense` で著者が指定したライセンスが適用されます。

- The **portal itself** (`index.html`, `scripts/`, and other files at the repository root) is released under the New BSD License (BSD 3-Clause). See [LICENSE](./LICENSE).
- The license of each **application** (`apps/<app_id>/`) is defined by that application. Unless stated otherwise, no copyright is claimed on AI-generated code, human-modified parts are under 0BSD, and prompts are licensed by their authors as given in `promptLicense` in `meta.json`.
