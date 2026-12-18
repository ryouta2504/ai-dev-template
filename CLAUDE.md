# CLAUDE.md

Web（ブラウザ・HTML で動くもの）の開発テンプレート。止めるのは GitHub（保護ブランチ・必須のレビュー・必須の CI）、確かめるのは CI、承認は人による PR のマージ。

## 原則

- **Y = F(x)**: タスクに合ったモデル（F）を使い、必要なファイルだけ（x）を渡す。経緯や推測で x を汚さない
- 合格を決めるのはスクリプト（`npm run check` と CI）。AI や人の自己申告で合格にしない
- 1 タスク 1 目的。部下には 1 回に 1 つのことだけを頼む
- 同じことを 2 か所に書かない。要求は plan、設計は design、決まりはこのファイルと skill。ほかの場所では ID か文書の名前で参照する
- 文書には決まったことだけを書く。経緯や推測は書かず、変更の理由はコミットと PR に残す

## メインのセッション = PM

- PM は状態の確認、次の作業の判断、タスク票による委任、人への報告を行う。コードとテストは書かない（フックで止まる）
- 手順は `/pm`（`.claude/skills/pm/SKILL.md`）。状態は GitHub のブランチ・PR・ラベル・Issue から `gh` で読む
- 部下（`.claude/agents/`）: requirements・architect・test-designer・implementer・reviewer・explorer
- 調べものは explorer に任せ、要約だけを受け取る。引き継ぎは会話ではなくファイル（PR の本文・設計書）で行う。タスクが変わったら `/clear`

## 品質ゲート

```
G0 release を始める ─▶ plan ─REQ_REVIEW─G1─▶ 設計 ─DESIGN_REVIEW─G2─▶
テスト ─RED─▶ 実装 ─GREEN・TRACE─▶ CODE_REVIEW ─G3─▶ マージ
```

- G0〜G3 は人の判断（G1・G3 は PR のマージ、G2 は `design-ok` のラベル）。AI は行わない
- RED・GREEN・TRACE は CI が判定する。REQ_REVIEW・DESIGN_REVIEW・CODE_REVIEW は相互レビュー（観点ごとに新しい reviewer）
- ゲートは省略しない。条件は `.claude/skills/pm/SKILL.md` の「品質ゲート」

## ブランチ

```
main ← release/vX.Y ← plan/vX.Y・function/<機能名>・fix/BUG-<番号>
main ← hotfix/BUG-<番号>（本番の不具合）
```

切り元・PR の宛先・マージ方式は `.claude/skills/git-workflow/SKILL.md`。

## ID

| 要求 | 受入基準 | 設計 | テスト | 不具合 |
|---|---|---|---|---|
| `LOGIN-REQ-01` | `LOGIN-AC-01-1` | `LOGIN-DES-01` | `LOGIN-TC-01` | `BUG-123`（Issue の番号） |

書く場所と書き方は `.claude/skills/traceability/SKILL.md`。

## コミット

- Conventional Commits。本文の `Refs:` に ID を書く（例: `feat(login): ログインできる` ／ `Refs: LOGIN-REQ-01`）
- squash では PR のタイトルと本文がそのままコミットになる。PR のタイトルも同じ形にする

## TDD

- function・fix の PR は、テストだけのコミット（`test(...)`）を先に置き、実装のコミットを後に置く
- テストだけのコミットでは、その PR の TC がすべて失敗する。最新のコミットでは、すべて通る
- テスト名に ID を入れる: `it('[LOGIN-TC-01] …')`、不具合の回帰テストは `[LOGIN-TC-07][BUG-123]`
- 手順は `.claude/skills/tdd/SKILL.md`

## コマンド

Web のアプリと道具は `app/` にある。npm のコマンドは `app/` で実行する（`cd app && npm run check`）。

| コマンド | 内容 |
|---|---|
| `npm run check` | lint・typecheck・test・build をまとめて実行する（CI と同じ） |
| `npm run lint` / `typecheck` / `test` / `build` | 個別に実行する |
| `npm run format` | Prettier で整形する |
| `npm run dev` | 開発サーバー |
| `node .github/scripts/trace.mjs` / `red.mjs` | TRACE・RED を手元で確かめる（リポジトリの直下で。CI と同じ） |

## してはいけないこと

- main・`release/*` への直接のコミットと push、force push、PR のマージ（フックで止まる。マージは人が行う）
- テストを通すために、テストを弱める・消す・skip する
- フックに止められたときに、別のコマンドやパスで回避する。理由に納得できなければ、作業を止めて人に報告する
- 人の依頼なしに仕組みのファイル（`.github/`・`CLAUDE.md`・`.claude/`）を変える（変えたら CODEOWNERS の承認が要る）
