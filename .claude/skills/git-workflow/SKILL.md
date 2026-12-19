---
name: git-workflow
description: ブランチの切り方、PR の宛先とマージ方式、コミットの書き方、不具合の直し方、ラベル。ブランチを切る・コミットする・PR を出すときに読む。
---

# ブランチとコミット

## ブランチ

| ブランチ | 切り元 | PR の宛先 | マージ方式 |
|---|---|---|---|
| `release/vX.Y` | main | main | マージコミット |
| `plan/vX.Y` | release/vX.Y | release/vX.Y | squash |
| `function/<機能名>` | release/vX.Y | release/vX.Y | squash |
| `fix/BUG-<番号>` | release/vX.Y | release/vX.Y | squash |
| `hotfix/BUG-<番号>` | main | main（その後 release にも取り込む） | squash |
| `chore/sync-main-vX.Y` | release/vX.Y | release/vX.Y | squash |
| `chore/<名前>`（テンプレートの変更） | main | main | squash |

- main と `release/*` には直接コミット・push しない。必ず PR を通す
- **`release/vX.Y` は人が作る**（G0）。AI は `release/*` に push できない（フックで止まる）。人は次のどちらかで作る
  - ターミナル（Claude Code の入力欄なら先頭に `!`）: `git push origin main:release/vX.Y`
  - GitHub の画面: ブランチの一覧 → New branch → 名前 `release/vX.Y`、元 `main`
- 機能の名前は plan で決めた短い英字。ID では大文字（`LOGIN`）、ブランチ名では小文字（`function/login`）
- 同時に進める release は 1 つ。今の release の仕上げ中に、次のバージョンの plan だけは先に始めてよい
- force push はしない。直すときは新しいコミットを積む

## コミット

Conventional Commits。本文の `Refs:` に ID を書く。

```
feat(login): ログインできる

Refs: LOGIN-REQ-01
```

```
fix(login): 空のパスワードで通る不具合を直す

Refs: BUG-123, LOGIN-AC-01-1
```

| 種類 | 使うとき |
|---|---|
| `test` | テストだけのコミット（TDD の RED） |
| `feat` | 機能の実装 |
| `fix` | 不具合の修正 |
| `docs` | plan・設計書 |
| `refactor`・`chore`・`ci`・`build` | 振る舞いを変えない変更 |

- squash では、PR のタイトルと本文がそのままコミットになる。PR のタイトルも Conventional Commits にし、本文に `Refs:` を書く
- 1 つの PR は 1 つの目的にする。取り下げが `git revert` 1 回で済むようにする

## 機能の PR の段階

1. 設計書のコミットで **Draft PR** を出す（宛先は release/vX.Y）
2. 人が設計を確認し、`design-ok` のラベルを付ける（G2）。PR は Draft のままにする。Ready for review にすると、テストのない PR として CI が落ちる
3. テストだけのコミット（`test(...)`）→ 実装のコミット（`feat(...)`）
4. CI が通り、レビューの指摘を直したら Ready for review にする（`gh pr ready`）
5. 人がマージする（G3）

## main の変更を release に取り込む

main にだけある変更（テンプレートの変更・hotfix）は、release に取り込んでから機能を進める。

1. `git switch -c chore/sync-main-vX.Y origin/release/vX.Y`
2. `git merge origin/main`（衝突したら、main の内容を正として直す）
3. push し、`release/vX.Y` 宛ての PR を出す（タイトル `chore: main の変更を release/vX.Y に取り込む`）
4. CI が通ったら、人がマージする

## release を終える

plan の機能がすべて release にマージされ、未解決の不具合がなくなったら行う。

1. PM が `release/vX.Y` → main の PR を出す（タイトル `chore(release): vX.Y`。本文に含む PR の番号と `Refs:` の REQ を書く）
2. CI が通ったら、人がマージする。マージ方式は**マージコミット**（squash しない）
3. 次の release は、人が main から新しく作る（G0）

## 不具合

| いつ見つかったか | どこで直すか | PR の宛先 |
|---|---|---|
| 機能の開発中（その function がまだマージされていない） | その `function/<機能名>` | release |
| リリースの確認中 | `fix/BUG-<番号>`（release から） | release |
| 本番 | `hotfix/BUG-<番号>`（main から） | main |

- 不具合は GitHub Issues で管理する（機能は Issues に登録しない）。ID は `BUG-<Issue の番号>`
- 直す前に、不具合を再現して失敗する回帰テストを書く（`.claude/skills/tdd/SKILL.md`）
- 直したバージョンはマイルストーン（`v1.2.1`）で残す
- hotfix をマージしたら、開発中の release にも取り込む（「main の変更を release に取り込む」）

## ラベル

| ラベル | 意味 | 付ける人 |
|---|---|---|
| `bug` | 不具合の Issue | 人・PM |
| `severity:high`・`severity:medium`・`severity:low` | 不具合の重大度 | 人 |
| `request` | 要望の Issue（CI の要求分析を動かす） | 人 |
| `design-ok` | 設計を承認した（CI のテストと実装を動かす） | 人だけ |
| `fix-me` | 不具合の修正を CI に任せる | 人・PM |
| `e2e` | release → main 以外の PR でも、CI で E2E を実行する（PR を作るときに付ける。後から付けたら、push か close・reopen で CI をやり直す） | 人・PM |
