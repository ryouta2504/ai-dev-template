# ai-dev-template

Web（ブラウザ・HTML で動くもの）を、AI（Claude Code）と人で開発するためのテンプレート。

- **止めるのは GitHub**: 保護ブランチ・必須のレビュー・必須の CI。AI を含めて、誰の変更も PR を通さないと入らない
- **確かめるのは CI**: `npm run check`（lint・型・テスト・ビルド）が合格を決める
- **承認は人**: PR のマージが承認。AI はマージしない
- **AI はチームで動く**: メインのセッションが PM になり、部下（サブエージェント）に 1 つずつ仕事を任せる

設計の背景と決定事項は [docs/design.md](docs/design.md)。

## 何がどこにあるか

直下は「仕組み」だけ。Web のアプリと道具は `app/` にまとめてある。

```
CLAUDE.md                  AI が毎回読む決まり（原則・品質ゲート・ブランチ・ID・コミット・TDD）
README.md                  このファイル
.claude/                   AI の仕組み
  agents/                  部下の定義（requirements・architect・test-designer・implementer・reviewer・explorer）
  skills/                  詳しい手順。必要なときだけ読む（/pm・TDD・トレーサビリティ・レビューなど）
  hooks/                   最小限の見張り（PM はコードを書かない、main への直接の push・force push・マージをしない）
  bot/                     AI の push と PR を bot（GitHub App）の名前で行う仕組み（docs/github-app-bot.md）
  settings.json            フックの登録と、禁止するコマンド
.github/
  workflows/ci.yml         CI。GREEN（app/ の npm run check）・TRACE・RED を判定する
  scripts/                 TRACE・RED の判定のスクリプトと、そのテスト
  pull_request_template.md PR の本文の雛形（Refs・確認の項目）
  ISSUE_TEMPLATE/bug.yml   不具合の報告の雛形（再現の手順・どこで見つけたか）
docs/                      文書
  design.md                この仕組みの設計
  github-setup.md          ブランチ保護の設定手順（管理者が GitHub の画面で行う）
  github-app-bot.md        AI 用の bot（GitHub App）の作り方と仕組み
app/                       Web のアプリと道具
  src/                     製品のコード（今は仮の main.ts だけ）。テストは対象の隣に置く（*.test.ts）
  tests/setup.ts           テストの準備
  index.html               アプリの入口のページ
  package.json             コマンドと道具の一覧。Prettier・lint-staged の設定もここ
  package-lock.json        道具の版の固定（自動で作られる）
  tsconfig.json            型チェックの設定
  vite.config.ts           ビルドとテストの設定
  eslint.config.js         lint の決まり
  .nvmrc                   Node.js の版（CI も使う）
```

`app/src/main.ts` と `app/index.html` は仮のもの。検査に対象がないと失敗するので置いてある。最初の機能を作るときに置き換える。

## はじめかた

1. このテンプレートからリポジトリを作る
2. `cd app && npm install`（コミットの前の検査も入る）
3. `npm run check` が通ることを確かめる
4. [docs/github-setup.md](docs/github-setup.md) の手順で、ブランチ保護を設定する
5. Claude Code を開き、`/pm` で始める

## 開発の流れ

```
main ← release/vX.Y ← plan/vX.Y・function/<機能名>・fix/BUG-<番号>
main ← hotfix/BUG-<番号>（本番の不具合）
```

| 段階 | 誰が | ゲート |
|---|---|---|
| リリースを始める | 人 | G0 |
| plan（要求と受入基準）を書く → PR | requirements | REQ_REVIEW → G1（人がマージ） |
| 機能ごとに設計を書く → Draft PR | architect | DESIGN_REVIEW → G2（人が `design-ok`） |
| 失敗するテストを書く | test-designer | RED（CI） |
| 実装する | implementer | GREEN・TRACE（CI） |
| レビューする | reviewer（観点ごとに新しく起動） | CODE_REVIEW |
| マージする | 人 | G3 |

詳しくは [CLAUDE.md](CLAUDE.md) と [.claude/skills/pm/SKILL.md](.claude/skills/pm/SKILL.md)。

## コマンド

`app/` で実行する。

| コマンド | 内容 |
|---|---|
| `npm run check` | 全部の検査（CI と同じ） |
| `npm run lint` | ESLint・html-validate・Prettier |
| `npm run typecheck` | 型チェック |
| `npm run test` | テスト（結果は `app/reports/junit.xml` にも出る） |
| `npm run build` | ビルド（`app/dist/`） |
| `npm run e2e` | E2E（Playwright。`app/e2e/`。初回は `npx playwright install chromium`） |
| `npm run dev` | 開発サーバー |
| `npm run format` | 整形 |

## まだないもの

- 相互レビューの記録の照合（今は決まりとして書いてあるだけ）
- CODEOWNERS（AI 用の bot を入れてから）
- CI の AI のエージェント（design.md の 13 章）
