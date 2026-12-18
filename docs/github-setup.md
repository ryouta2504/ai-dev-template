# GitHub の設定手順（ブランチ保護）

リポジトリの管理者が、GitHub の画面で行う手順。AI（Claude Code）は行わない。

この設定で、main と `release/*` には、AI を含めて誰の変更も **PR・作者以外の承認・CI の合格** を通さなければ入らなくなる。

- 画面の項目名は、GitHub の英語の表示のまま書く
- 非公開のリポジトリでブランチ保護（Rulesets）を使うには、GitHub の有料プラン（Pro・Team 以上）が要る。公開のリポジトリは無料で使える

## 0. 前もって

1. 骨組みのファイル（`.github/workflows/ci.yml` を含む）を、作業用のブランチから main へ PR で入れる
2. その PR で CI（ジョブ名 `check`）が一度動いたことを確かめる
   - 必須のステータスチェックの候補には、**一度でも動いたチェック**しか出てこない。先に CI を動かしておく
3. 次のラベルを作る（Issues → Labels → New label）
   - `bug`・`severity:high`・`severity:medium`・`severity:low`・`request`・`design-ok`・`fix-me`
   - 意味は `.claude/skills/git-workflow/SKILL.md` の「ラベル」

## 1. マージの方式（Settings → General → Pull Requests）

| 項目 | 設定 | 理由 |
|---|---|---|
| Allow merge commits | オン。Default commit message は **Pull request title** | release → main だけで使う |
| Allow squash merging | オン。Default commit message は **Pull request title and description** | 機能・不具合の PR は squash。PR の本文の `Refs:` がコミットに残る |
| Allow rebase merging | **オフ** | 使わない |
| Always suggest updating pull request branches | オン | 最新の宛先で CI を通すため |
| Automatically delete head branches | オン | マージ済みのブランチを残さない |

## 2. main を守る（Settings → Rules → Rulesets → New ruleset → New branch ruleset）

| 項目 | 設定 |
|---|---|
| Ruleset Name | `main` |
| Enforcement status | **Active** |
| Bypass list | **空のまま**（管理者も例外にしない） |
| Target branches | Add target → **Include default branch** |

Rules（下の表にないものはオフのまま）:

| ルール | 設定 |
|---|---|
| Restrict deletions | オン |
| Require a pull request before merging | オン |
| 　Required approvals | **1** |
| 　Dismiss stale pull request approvals when new commits are pushed | オン（承認の後に変わったら、承認し直す） |
| 　Require review from Code Owners | オン（CODEOWNERS を置いてから効く。下の「4.」） |
| 　Require approval of the most recent reviewable push | オン（最後に push した人以外の承認を求める） |
| 　Require conversation resolution before merging | オン（レビューの指摘を残したままマージしない） |
| 　Allowed merge methods | **Merge** と **Squash**（release → main はマージコミット、hotfix → main は squash） |
| Require status checks to pass | オン |
| 　Require branches to be up to date before merging | オン |
| 　Status checks that are required | Add checks → **`check`**（GitHub Actions） |
| Block force pushes | オン |

「Create」を押して保存する。

## 3. release/* を守る（もう 1 つ ruleset を作る）

「2.」と同じ手順で、次だけを変える。

| 項目 | 設定 |
|---|---|
| Ruleset Name | `release` |
| Target branches | Add target → **Include by pattern** → `release/**` |
| Allowed merge methods | **Squash** だけ（plan・function・fix の PR は squash） |

## 4. CODEOWNERS（担当者が決まってから）

仕組みのファイルを変えるときに、決まった人の承認を必須にする。担当者はまだ決まっていない（`docs/design.md` の「未決事項」）。決まったら、`.github/CODEOWNERS` を PR で追加する。

```
# 仕組みのファイル。<担当者> は GitHub のユーザー名かチーム名（@org/team）
/.github/   <担当者>
/.claude/   <担当者>
/CLAUDE.md  <担当者>
```

- CODEOWNERS に書いた人とチームには、リポジトリへの書き込みの権限が要る
- 「2.」の Require review from Code Owners がオンなら、追加した時点から効く

## 5. GitHub Actions の権限（Settings → Actions → General）

| 項目 | 設定 |
|---|---|
| Workflow permissions | **Read repository contents and packages permissions** |
| Allow GitHub Actions to create and approve pull requests | **オフ** |

- CI の AI のエージェント（`docs/design.md` の 13 章）を入れるときに、ワークフローごとに必要な権限だけを付け直す。Actions が PR を承認できる設定はオンにしない

## 6. 設定できたかを確かめる

作業用のブランチを 1 つ作り、次を試す。

| 試すこと | 期待する結果 |
|---|---|
| main へ直接 push する（`git push origin HEAD:main`） | 拒否される（`GH013: Repository rule violations`） |
| main へ force push する | 拒否される |
| PR を出し、CI が終わる前にマージしようとする | マージのボタンが押せない |
| CI が通った PR を、承認なしでマージしようとする | マージのボタンが押せない |
| PR の作者が自分で承認しようとする | 承認できない（GitHub の仕様） |
| release/vX.Y への PR で、マージの方式を選ぶ | Squash だけが選べる |

試しに作ったブランチと PR は、確かめた後に閉じて消す。

## 注意

- **承認は、PR の作者以外の人が行う**。ローカルの Claude Code は、人の GitHub のアカウント（`gh` の認証）で PR を出すため、PR の作者はその人になる。その人は自分の PR を承認できないので、**別の人の承認が要る**
- 1 人で運用すると、承認する人がいなくなりマージできない。下の「1 人で運用するとき」に従う
- CI のジョブの名前（`.github/workflows/ci.yml` の `check`）を変えたら、「2.」「3.」の Status checks も直す。直さないと、どの PR もマージできなくなる

## 1 人で運用するとき

PR の作者は、自分の PR を承認できない（GitHub の仕様）。ローカルの AI が人のアカウントで PR を出すと、1 人では承認できない。次の順に進める。

1. **当面**: 「2.」「3.」の Rulesets で、Required approvals を **0**、Require approval of the most recent reviewable push を **オフ** にする
   - PR が必須なこと、CI（`check`）の合格が必須なこと、force push と削除の禁止は残す
   - 人がレビューしてマージすることを、承認とする（AI はマージしない）
2. **その後**: AI 用の bot（GitHub App）を作り、AI の push と PR を bot の名前で行う。手順は [github-app-bot.md](github-app-bot.md)
   - PR の作者が bot になるので、人が自分のアカウントで承認できる
   - bot で PR を出せることを確かめたら、Required approvals を **1** に、Require approval of the most recent reviewable push を **オン** に戻す
- 2 つ目の個人のアカウントを作って自分の PR を承認することはしない。無料の個人アカウントは 1 人 1 つまで（GitHub の規約）
