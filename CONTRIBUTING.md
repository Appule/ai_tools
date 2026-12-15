# Contributing to Open-Prompted Anime Tools

[👉 Jump to Japanese (日本語の記述へジャンプ)](#japanese-日本語)

---

## English Guide

Thank you for your interest in contributing to **Open-Prompted Anime Tools**!

### Important Notice

Please note that the contribution guidelines described here **do not** explain how to contribute to the core OpenToonz software repository, nor to the OpenToonz website (`opentoonz.github.io`) repository. This repository is exclusively for adding small-scale, AI-generated web applications to the `apps/` folder of "Open-Prompted Anime Tools".

---

### 1. Required Files

To add a new web application, you must prepare a dedicated folder named after your application (using a unique, URL-friendly lowercase string, e.g., `my_awesome_tool`) containing the following two files:

#### ① `index.html` (Application Body)

* A single, standalone web application page.
* Everything the app needs (CSS, JavaScript, images, and fonts) must be embedded in this one file. The only exception is the libraries listed in `scripts/cdn-libraries.json`, which may be loaded from their registered CDN URLs. The app must not load anything else from external servers, and must not send anything to external servers. Ordinary links that users click to open another site are fine.
* Every app carries a Content-Security-Policy tag that limits which servers the browser may contact. You do not need to write it yourself. See "5. Automated Checks" below. The tag cannot stop every way of sending data, so the rule above must still be followed.
* The portal opens your app as a standalone page in a new browser tab. Design it to work as an ordinary full-page web app.

#### ② `meta.json` (Metadata Configuration)

* A structured JSON file that contains information used for the portal's search, the app details page, and license information.
* **Highly Encouraged:** We strongly recommend sharing your AI prompt URLs via `promptUrl`. Disclosing the exact prompts used to build your app helps the open-source community learn, iterate, and share engineering know-how!

##### `meta.json` Specification Example:

```json
{
  "id": "my_awesome_tool",
  "name": "My Awesome Anime Tool",
  "shortDescription": "A brief 1-2 sentence description explaining what this tool does for animation production.",
  "tags": ["Animation", "Cleanup", "Helper"],
  "searchKeywords": ["ink&paint", "helper", "automated"],
  "aiInfo": {
    "model": "Gemini",
    "version": "3.5"
  },
  "manual": "1. Drag and drop your file.\n2. Click the process button.\n3. Download the corrected result.",
  "author": "Your Name or Github Username",
  "promptUrl": "https://gemini.google.com/share/d/example-share-link",
  "promptLicense": "CC BY 4.0",
  "referencedOSS": [
    {
      "name": "Name of OSS",
      "url": "https://github.com/path/to/oss/repo",
      "license": "MIT License"
    }
  ],
  "referenceArticles": [
    {
      "title": "Title of the article",
      "url": "https://stackoverflow.com/path/to/article"
    }
  ],
  "screenshots": ["main-screen.png"]
}

```

##### Metadata Field Details:

* **`aiInfo`** (Required): The AI you used to build the app. `model` is the name of the service or tool (for example `Claude Code` or `Gemini`), and `version` is the model you chose in it (for example `Opus 5.5` or `3.5`). If you used more than one AI, write a list: `[{ "model": "Claude Code", "version": "Opus 5.5" }, { "model": "Gemini", "version": "3.5" }]`.
* **`screenshots`** (Optional): Screenshots of your app, up to 5. Put the image files in your app folder and list their file names here. File names may use only lowercase letters, digits, `_` and `-`, and must end in `.png`, `.jpg`, `.jpeg` or `.webp`. Each image must be 1 MB or smaller. Every image in your app folder must be listed here. **Images are published.** Do not show unreleased work or other people's information in them, and remove metadata such as location data before adding them.
* **`referencedOSS`** (Optional): If you explicitly instructed the AI to refer to specific open-source software (OSS) source codes in your prompts, list their name, URL, and license here. **Crucial:** If `referencedOSS` is present, you *must* ensure compliance with that OSS license. For example, if you referenced an OSS under the MIT License, you must include its original copyright notice and the full license text within the comments section of your application's `index.html`.
* **`referenceArticles`** (Optional): If you explicitly instructed the AI to refer to specific web articles, documentation, or blog posts in your prompts, list their titles and URLs here.

---

### 2. Internationalization (i18n) Policy

As an application developer, **you do not need to worry about multi-language internationalization for the time being.** You are free to publish your tool developed solely in your native language.

These applications are primarily intended to fulfill niche demands on the animation production floor, meaning immediate localized needs in other countries may not be as high. Forcing developers to handle complex i18n workflows from the start could discourage valuable contributions.

Upon initial release, we will rely entirely on the web browser's built-in machine translation features to handle the translation of the app's UI (After all, this platform leverages AI!) Any deeper internationalization work can be left to other community members who genuinely need the tool in their language and choose to step up and implement it later.

---

### 3. Directory Structure

Please arrange your files under the `apps/` path exactly as shown below:

```text
ai_tools/ (Repository Root)
└── apps/
    └── my_awesome_tool/        <-- Create your custom folder here
        ├── index.html          <-- Your app file
        └── meta.json           <-- Your metadata config

```

---

### 4. Submission & Workflow

1. **Fork & Branch**: Fork the repository and create a new branch named after your tool (e.g., `add_my_awesome_tool`).
2. **Commit Files**: Place your dedicated app folder under `apps/`. Ensure everything works perfectly via local file browser opening.
3. **Submit a Pull Request**: Push your branch to GitHub and open a Pull Request (PR) against the main branch.
4. **Review & Merge**: Community maintainers will review your standalone HTML page and configuration for safety and UI responsiveness.
5. **Automatic Index Update**: Once your PR is approved and merged, a **GitHub Actions automation script** will trigger automatically. It scans your new folder, parses your `meta.json`, and seamlessly updates the platform's central dictionary (`apps-index.js`). Your app will be live instantly without any manual overhead!

---

### 5. Automated Checks

Every Pull Request is checked automatically. The check confirms that the app is a single self-contained file, that it loads nothing from external servers except registered libraries, and that it carries the required Content-Security-Policy tag.

You can run the same check on your own PC (Node.js 20 or later is required):

```bash
node scripts/opat-check.mjs --apply-csp apps/my_awesome_tool
```

* `--apply-csp` inserts the Content-Security-Policy tag into your HTML. It also adds the `integrity` and `crossorigin` attributes to tags that load registered libraries, so you can write an ordinary CDN tag such as `<script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>`.
* Problems are reported as `error` (must be fixed) or `warning` (a maintainer will look at it).

If you cannot run the command, submit the Pull Request anyway. A maintainer can run it for you.

#### Libraries

* Only maintainers can add libraries to `scripts/cdn-libraries.json`. If your app needs a library that is not listed, ask for it in your Pull Request or in an Issue. A maintainer will register it in a separate Pull Request.
* A library that is not registered can still be used by embedding its official file in your HTML as it is (your AI can do this for you). Include its license notice.

---
<a name="japanese-日本語"></a>

## Japanese (日本語ガイド)

**Open-Prompted Anime Tools** へアプリケーションの追加をご検討いただき、ありがとうございます！

### 重要なお知らせ

このガイドで説明されている貢献方法は、**OpenToonz（ソフトウェア）本体のリポジトリに関するものでもありませんし、OpenToonzウェブサイト（`opentoonz.github.io`）のリポジトリに関するものでもありません。** このリポジトリは「Open-Prompted Anime Tools」専用で、`apps` フォルダ配下へ小規模なAI生成Webアプリケーションを追加するための手順のみを説明します。

---

### 1. 用意する必要のあるファイル

新しいアプリケーションを追加する際は、アプリケーションごとに固有のフォルダ（例: `my_awesome_tool` などの英数字・アンダースコアからなる重複しないフォルダ名）を作成し、その中に以下の2つのファイルを配置してください。

#### ① `index.html` (アプリケーション本体)

* 1ページで完結するスタンドアロンなWebアプリケーション。
* アプリが必要とするもの（CSS、JavaScript、画像、フォント）は、すべてこのファイルの中に埋め込んでください。例外は `scripts/cdn-libraries.json` に登録されたライブラリで、登録された CDN の URL から読み込めます。それ以外のものを外部のサーバーから読み込むことと、外部のサーバーへ何かを送ることはできません。利用者がクリックして別のサイトを開く通常のリンクは使えます。
* すべてのアプリには、ブラウザが通信できる相手を制限するタグ（Content-Security-Policy）が入ります。ご自身で書く必要はありません。下の「5. 自動チェック」をご覧ください。このタグですべての送信を防げるわけではないため、上のルールは必ず守ってください。
* ポータルは、アプリを独立したページとして、ブラウザの新しいタブで開きます。通常の1ページの Web アプリとして動くように作ってください。

#### ② `meta.json` (メタデータ設定ファイル)

* ポータル側の検索、アプリの詳細の表示、およびライセンス情報の表示に使用する構造化データファイルです。
* **プロンプト共有の推奨:** 本プラットフォームでは、開発に用いたAIのプロンプト（`promptUrl`）を積極的に公開・共有することを強く推奨しています。具体的な指示文や設計ノウハウをコミュニティ全体で共有することで、他のメンバーがツールをさらに改良・発展させるための大きな助けとなります。

##### `meta.json` の書き方・記述例:

```json
{
  "id": "my_awesome_tool",
  "name": "便利なアニメ制作ツール",
  "shortDescription": "1〜2文の短い説明文。アニメ制作の特定の作業（例：動画のチェックなど）を効率化する、など",
  "tags": ["動画", "チェック", "効率化"],
  "searchKeywords": ["awesome", "tool", "check", "helper"],
  "aiInfo": {
    "model": "Gemini",
    "version": "3.5"
  },
  "manual": "1. 処理したいファイルを画面へドラッグ＆ドロップします。<br>2. 解析ボタンをクリックします。<br>3. 生成されたファイルをダウンロードします。",
  "author": "あなたの名前 または GitHubユーザー名",
  "promptUrl": "https://gemini.google.com/share/d/example-share-link",
  "promptLicense": "CC BY 4.0",
  "referencedOSS": [
    {
      "name": "OSSの名称",
      "url": "https://github.com/path/to/oss/repo",
      "license": "MIT License"
    }
  ],
  "referenceArticles": [
    {
      "title": "技術解説記事のタイトル",
      "url": "https://qiita.com/path/to/article"
    }
  ],
  "screenshots": ["main-screen.png"]
}

```

##### 項目の詳細説明:

* **`aiInfo`**（必須）: アプリの作成に使った AI です。`model` には使ったサービスやツールの名前（例：`Claude Code`、`Gemini`）を、`version` にはその中で選んだモデルの名前（例：`Opus 5.5`、`3.5`）を書きます。複数の AI を使った場合は、`[{ "model": "Claude Code", "version": "Opus 5.5" }, { "model": "Gemini", "version": "3.5" }]` のように並べて書きます。
* **`screenshots`**（省略可）: アプリのスクリーンショットです（5 枚まで）。画像のファイルをアプリのフォルダに置き、そのファイル名をここに書きます。ファイル名に使えるのは小文字の英字、数字、`_`、`-` だけで、拡張子は `.png`、`.jpg`、`.jpeg`、`.webp` のどれかです。1 枚 1 MB までです。アプリのフォルダの画像は、すべてここに書いてください。**画像は公開されます。** 制作中の作品や他の人の情報を写さないでください。また、位置情報などのメタデータは消してから置いてください。
* **`referencedOSS`**（省略可）: AIへのプロンプト内で参照先として明示的に指示したOSS（オープンソースソフトウェア）のソースコードがある場合、その名称、URL、ライセンスをここに記載します。,<br>
**重要:** `referencedOSS` が存在する場合、参照元のOSSライセンスに必ず準拠してください（例：MITライセンスで公開されたOSSを参照・利用した場合は、元の著作権表示とライセンス全文を `index.html` 内のコメントとして明示的に記述するなど）。
* **`referenceArticles`**（省略可）: AIへのプロンプト内で参照先として明示的に指示したWeb上の技術解説記事やブログ投稿がある場合、そのタイトルとURLをここに記載します。

---

### 2. アプリケーションの国際化（i18n）について

アプリケーションの開発者は、**当面の間、国際化（i18n）への対応を気にする必要はありません。** ご自身の国の言語（日本語など）で開発しただけの状態で、そのまま公開していただいて構いません。

これらのアプリケーションは、制作現場におけるニッチな需要を満たすために作られることを想定しています。そのため、最初から他国からのニーズが自国よりも多いケースは稀であり、さらに投稿者に多言語対応の手間を強いることがアプリの投稿意欲を損なってしまう恐れがあるためです。

公開時、アプリのUI翻訳については**ブラウザの機械翻訳機能に期待します**（このプラットフォームはAIを活用するものなのですから！）。その後の本格的な国際化作業については、そのツールを必要とする他の国のコミュニティメンバーが、あなたの代わりに引き受けて対応してくれることを期待しても良いでしょう。

---

### 3. ファイルの配置場所（フォルダ構成）

ファイルは必ず以下のルールに従い、`apps/` の直下に配置してください。

```text
ai_tools/ (リポジトリルート)
└── apps/
    └── my_awesome_tool/          <-- ここを新規作成
        ├── index.html            <-- アプリ本体
        └── meta.json             <-- メタデータ設定ファイル

```

---

### 4. プルリクエスト（PR）から公開までの流れ

1. **フォークとブランチ作成**: リポジトリをフォークし、追加するツール名にちなんだ新しい作業ブランチ（例: `add_my_awesome_tool`）を作成します。
2. **ファイルのコミット**: `apps/` 配下に作成したフォルダとファイルをコミットします。HTMLをPC上で直接ダブルクリックして、ローカル環境でも崩れなく動くか事前に確認してください。
3. **プルリクエストの提出**: あなたのブランチをGitHubにプッシュし、元のリポジトリの `main` ブランチに向けてPull Request（PR）を作成します。
4. **レビューとマージ**: コミュニティのメンテナーが、HTMLコードの安全性やUIのレスポンシブ対応状況などを確認（レビュー）し、問題がなければプロジェクトにマージします。
5. **インデックスの自動更新**: PRがマージされると同時に、裏側で **GitHub Actions の自動化スクリプト** が自動的に起動します。スクリプトが新規追加されたフォルダ内の `meta.json` を読み込み、全体のインデックスファイルである `apps-index.js` を作り直し、アプリと一緒にWebサイトへ公開します。これによりあなたのアプリが利用可能になります。

---

### 5. 自動チェック

プルリクエストは、すべて自動でチェックされます。チェックする内容は、アプリが1つのファイルで完結していること、登録されたライブラリ以外を外部のサーバーから読み込んでいないこと、決められた Content-Security-Policy のタグが入っていることです。

同じチェックを、ご自身のPCでも実行できます（Node.js 20 以降が必要です）。

```bash
node scripts/opat-check.mjs --apply-csp apps/my_awesome_tool
```

* `--apply-csp` を付けると、Content-Security-Policy のタグをHTMLに自動で挿入します。登録されたライブラリを読み込むタグには、`integrity` と `crossorigin` の属性も自動で付けます。そのため、`<script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>` のような普通の CDN のタグを書くだけで構いません。
* 問題は `error`（修正が必要）か `warning`（メンテナーが確認します）として表示されます。

コマンドを実行できない場合は、そのままプルリクエストを出してください。メンテナーが代わりに実行します。

#### ライブラリ

* `scripts/cdn-libraries.json` にライブラリを登録できるのは、メンテナーだけです。登録されていないライブラリが必要な場合は、プルリクエストか Issue で依頼してください。メンテナーが、別のプルリクエストで登録します。
* 登録されていないライブラリも、公式の配布ファイルの中身をそのままHTMLに埋め込めば使えます（AIに頼めます）。その場合は、ライセンス表記も入れてください。
