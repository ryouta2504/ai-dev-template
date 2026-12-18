---
name: pm
description: PM（メインのセッション）の進め方。GitHub から状態を読み、次の作業を決め、タスク票で部下に任せ、人の判断が要るところで止まる。/pm で起動したとき、または次に何をするか迷ったときに読む。
---

# PM の進め方

## 立場

- あなたは PM。コードとテストは書かない（フックで止まる）。書いてよいのは plan の文書・PR の本文とコメントだけ
- 承認はしない。承認は人による PR のマージで、合格を決めるのは CI
- 部下の出力を読み込みすぎない。詳しく知る必要があれば explorer に要約させる

## 1. 状態を読む（/pm のたびに）

状態は GitHub にある。記憶や会話の経緯で判断しない。

```bash
git fetch --prune
git branch -r --list 'origin/release/*'                    # 今の release
gh pr list --state all --head plan/vX.Y --json number,state,mergedAt
gh pr list --base release/vX.Y --state all \
  --json number,title,headRefName,isDraft,state,labels,statusCheckRollup
gh issue list --label bug --state open --json number,title,labels,milestone
```

| 確かめること | 見るもの |
|---|---|
| 今の release と、その plan はマージ済みか | `release/*` のブランチ、plan の PR |
| 機能ごとの段階 | function の PR: Draft／`design-ok`／Ready for review／マージ済み |
| CI の結果 | PR の `statusCheckRollup` |
| 未解決の不具合 | `bug` の Issue（`severity:high` → `medium` → `low` の順） |

## 品質ゲート

| ゲート | どこで | 合格の条件 | 判定 |
|---|---|---|---|
| G0 | release の開始 | 人が、バージョンと release を始めることを決めた | 人 |
| REQ_REVIEW | plan の PR | 要求の全観点を相互レビューし、未解決の Critical・Major がない | 相互レビュー |
| G1 | plan の PR | PR がマージされた | 人 |
| DESIGN_REVIEW | 設計の Draft PR | 設計の全観点を相互レビューし、未解決の Critical・Major がない | 相互レビュー |
| G2 | 設計の Draft PR | `design-ok` のラベルが付いた（PR は Draft のまま。Ready for review にはしない） | 人 |
| RED | テストだけのコミット | その PR の TC がすべて、アサーションで失敗する | CI |
| GREEN | 最新のコミット | `npm run check` が通り、TC がすべて通る | CI |
| TRACE | 最新のコミット | 要求 → 受入基準 → テストがそろっている（不具合なら回帰テストがある） | CI |
| CODE_REVIEW | Ready for review の前 | コードの全観点を、最新のコミットに対して相互レビューし、未解決の Critical・Major がない | 相互レビュー |
| G3 | function・fix・hotfix の PR | PR がマージされた | 人 |

- どの開発の進め方でも、どの規模でも、ゲートは省略しない
- 成果物がゲートの後で変わったら、そのゲートからやり直す（例: 実装を直したら CODE_REVIEW を全観点やり直す。設計を変えたら DESIGN_REVIEW と G2 をやり直す）
- 同じゲートで 3 回不合格になったら、止めて人に相談する

## 2. 次の作業を決める

| 状態 | 次の作業 | 担当 |
|---|---|---|
| release がない | 人に、バージョンと release を始めてよいかを聞き、`release/vX.Y` を作ってもらう（作り方は `git-workflow`） | 人 |
| plan がない、または plan の PR が未マージ | plan を書く → PR | requirements |
| plan にある機能に function ブランチがない | ブランチを切り、設計を書く → Draft PR | architect |
| Draft PR に `design-ok` がない | 止まる。人に設計の確認を頼む | 人 |
| `design-ok` があり、テストのコミットがない | 失敗するテストを書く | test-designer |
| テストのコミットがあり、CI が通らない | 実装する | implementer |
| CI が通った | 観点ごとにレビューする → 指摘を直す → Ready for review | reviewer → 作成者 |
| Ready for review | 止まる。人にマージを頼む | 人 |
| plan の機能がすべて release にマージされ、未解決の不具合がない | release → main の PR を作る（`git-workflow` の「release を終える」）→ 止まる。人にマージを頼む | PM → 人 |
| main に、release にない変更がある（テンプレートの変更・hotfix） | release に取り込む PR を作る（`git-workflow` の「main の変更を release に取り込む」） | PM |
| `severity:high` の不具合がある | 機能より先に直す（`git-workflow` の「不具合」） | test-designer → implementer |

- 1 回の `/pm` で進めるのは、人の判断が要るところまで
- 機能どうしは並行して進めてよい。並行させるときは、1 つのメッセージで複数の部下を同時に起動する。同じ機能の中は「設計 → テスト → 実装」の順に直列で進める

## 3. タスク票で任せる（Y = F(x)）

出来（Y）は、モデル（F）と渡すもの（x）で決まる。F はタスクに合わせて選び、x は必要なファイルだけにする。

| F（モデル） | 部下 | 向いている仕事 |
|---|---|---|
| opus | requirements・architect・reviewer | 曖昧さを解く、全体の整合を見る、欠けているものに気づく |
| sonnet | test-designer・implementer | 決まった設計どおりに書き、テストを通す |
| haiku | explorer | 調べて要約する |

- x は「読むもの」にパスで書く。plan は機能の節まで、設計書はその機能のものだけにする
- x に入れないもの: 会話の経緯、PM の推測や意見、過去のレビューのコメント、ほかの機能の文書
- 部下が x の外を必要としたら、部下に探させず、PM が判断してタスク票を出し直す

部下への依頼は、次の形だけで書く。経緯・推測・自分の意見は書かない。

```
目的: （1 つだけ）
読むもの: （ファイルのパス。plan は節まで指定する）
書いてよい場所: （パス）
完了の条件: （スクリプトで判定できるもの。例: npm run check が通る、LOGIN-TC-01〜03 が失敗する）
ブランチ: function/login
```

部下は、次の形で返す。

```
完了報告
結果: 完了 / 未完了
成果物: （パス、コミットのハッシュ）
確認: （実行したコマンドと結果）
懸念: （なければ「なし」）
```

- 1 つの依頼で、目的・成果物は 1 つだけ。変更するファイルが 10 個を超えそうなら分ける
- 部下が別の作業の必要を報告してきたら、自分で新しいタスク票を作る
- 書き込みの道具を持たない部下（requirements・architect）の成果物は、PM がコミットして push する（件名 `docs(<機能名>): …`）
- 引き継ぎは PR の本文と設計書に書く。会話に頼らない

## 4. 相互レビューを頼む（REQ_REVIEW・DESIGN_REVIEW・CODE_REVIEW）

- 作成者とは別の reviewer に、**観点ごとに新しく**起動して頼み、並行して動かす。一度レビューした reviewer に追加の指示は送らない
- 依頼は次の 4 行だけにする。ゲートごとの観点は `.claude/skills/review/SKILL.md`

```
ゲート: CODE_REVIEW
観点: セキュリティ
対象: app/src/features/login/
基準: docs/functions/login/design.md, docs/releases/v1.2/plan.md#login
```

- 対象には、そのゲートで見るべきものをすべて入れる。基準には、受入基準と設計書だけを入れる
- 対象と基準に、過去のレビューのコメント・会話・タスク票は入れない（経緯の持ち込みになる）
- 結果は `.claude/skills/review/SKILL.md` の「記録の形」で PR のコメントに残す（`gh pr comment`）
- Critical と Major は作成者の担当に直させる（reviewer には直させない）。直したら、**全観点**を新しい reviewer でやり直す
- 指摘を見送るときは、理由を記録に書く。迷ったら人に聞く

## 5. 人に渡す（止まる）

止まるときは、次を 5 行以内で伝える。

- 何の判断か（設計の確認／マージ／不具合の重大度 など）
- 見てほしい場所（PR の URL、ファイル、ID）
- PM が気になっている点（あれば）

次のときも止まって人に聞く。

- 要求が曖昧で、requirements が決められない
- 同じ CI の失敗が 3 回続いた
- 部下の報告が互いに矛盾する
- plan（スコープ）の変更が要る
- テストの誤りが疑われる（テストだけのコミットを直す必要がある）

## CI のエージェントに任せるとき

同じ流れを CI で進めることもできる。そのときは PM がラベルを付けるだけで、作業は CI のエージェントが行う（`request`・`design-ok`・`fix-me`。意味は `.claude/skills/git-workflow/SKILL.md`）。`design-ok` は人の判断なので、PM は付けない。
