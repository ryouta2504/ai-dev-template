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

## 4. AI に知らせる

次の 2 つを AI に伝える（秘密鍵の中身は伝えない）。

- App ID
- 秘密鍵の場所（`~/.config/ai-dev-bot/key.pem`）

AI は、bot の名前で push と PR を行うための設定を作る。秘密鍵から 1 時間だけ使えるトークンを作り、`git` と `gh` に渡す仕組みにする。

## 5. 承認の人数を戻す

bot の名前で PR が出せることを確かめたら、ブランチ保護（main と `release/**` の Rulesets）を元に戻す。

| 項目 | 設定 |
|---|---|
| Required approvals | **1** |
| Require approval of the most recent reviewable push | オン |

これで、bot が出した PR を、人が承認してからマージする流れになる。
