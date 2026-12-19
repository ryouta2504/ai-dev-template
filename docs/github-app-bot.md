# AI 用の bot（GitHub App）を作る手順

リポジトリの管理者が、GitHub の画面で行う手順。AI（Claude Code）は行わない。

AI の push と PR を、人のアカウントではなく bot の名前で行うようにする。PR の作者が bot になるので、人が自分のアカウントで **承認** できる。1 人で運用していても「AI が作者、人が承認者」が GitHub に記録される。

- 画面の項目名は、GitHub の英語の表示のまま書く
- bot の権限は「ブランチへの push と、PR・Issue・コメントの作成」だけにする。マージは、ブランチ保護で人だけが行う

## 1. GitHub App を作る

右上のアイコン → Settings → Developer settings → GitHub Apps → **New GitHub App**

| 項目 | 設定 |
|---|---|
| GitHub App name | 例: `<ユーザー名>-ai-dev-bot`（GitHub 全体で重複できない） |
| Homepage URL | このリポジトリの URL |
| Webhook → Active | **オフ** |
| Where can this GitHub App be installed? | **Only on this account** |

Permissions → Repository permissions（下の表にないものは No access のまま）:

| 権限 | 設定 | 使いみち |
|---|---|---|
| Contents | **Read and write** | 作業用のブランチへの push |
| Pull requests | **Read and write** | PR の作成・更新・コメント |
| Issues | **Read and write** | 不具合の Issue へのコメント・ラベル |
| Metadata | Read-only（自動で付く） | |

- **Workflows には権限を付けない**。bot は `.github/workflows/` を変えられない（仕組みのファイルは人が変える）
- **Administration には権限を付けない**。bot はブランチ保護を変えられない

「Create GitHub App」を押す。

## 2. 秘密鍵を作り、安全に置く

1. 作った App の画面（General）で、**App ID** を控える
2. 同じ画面の Private keys → **Generate a private key**。`.pem` のファイルがダウンロードされる
3. ファイルを、リポジトリの外の決まった場所に移し、自分だけが読めるようにする
   ```bash
   mkdir -p ~/.config/ai-dev-bot
   mv ~/Downloads/<ダウンロードしたファイル>.pem ~/.config/ai-dev-bot/key.pem
   chmod 600 ~/.config/ai-dev-bot/key.pem
   ```

- 秘密鍵は、リポジトリ・チャット・Issue に貼らない。漏れたら、同じ画面で鍵を消して作り直す

## 3. このリポジトリにだけ入れる

App の画面 → Install App → 自分のアカウントの **Install** → **Only select repositories** → このリポジトリを選ぶ → Install

## 4. bot の設定を置く

`~/.config/ai-dev-bot/app.json` を作り、自分だけが読めるようにする（`chmod 600`）。

```json
{
  "app_id": 1234567,
  "slug": "<App の名前>",
  "bot_user_id": 12345678
}
```

- `app_id`: 「1.」で控えた App ID
- `slug`: App の URL（`https://github.com/apps/<slug>`）の最後の部分
- `bot_user_id`: `gh api 'users/<slug>%5Bbot%5D' --jq .id` で調べる

置いたら、Claude Code のセッションを新しく始める。始めたときに「git と gh を bot（…[bot]）の名前で動かします」と出れば効いている。

### 仕組み

- `.claude/hooks/session-bot.mjs`（SessionStart）が、設定があるときだけ、そのセッションの Bash の環境変数を変える。人のターミナルの git と gh は変えない
  - `gh`: PATH の先頭の `.claude/bot/bin/gh` が、bot のトークンを `GH_TOKEN` に入れて本物の gh を動かす
  - `git push`: credential helper を `.claude/bot/git-credential.mjs` だけにする
  - コミットの作者: `<slug>[bot]`
- トークンは `.claude/bot/token.mjs` が秘密鍵から作る。使えるのはこのリポジトリだけで、1 時間で切れる（控えは `~/.config/ai-dev-bot/token.json`）
- トークンを作れないときは、人のアカウントで動かずに止まる
- bot には Workflows の権限がない。`.github/workflows/` を変えるコミットは bot では push できないので、人のターミナルで push する
- 設定を外すときは `~/.config/ai-dev-bot/` を消し、セッションを始め直す

## 5. 承認の人数を戻す

bot の名前で PR が出せることを確かめたら、ブランチ保護（main と `release/**` の Rulesets）を元に戻す。

| 項目 | 設定 |
|---|---|
| Required approvals | **1** |
| Require approval of the most recent reviewable push | オン |

これで、bot が出した PR を、人が承認してからマージする流れになる。
