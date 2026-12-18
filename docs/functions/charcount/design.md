# CHARCOUNT の設計

- 要求: docs/releases/v0.1/plan.md の「CHARCOUNT: 文字数カウンター」

## 前提

- 対象の環境: 主要ブラウザ（Chrome・Edge・Safari・Firefox）の最新版だけ。どれも `Intl.Segmenter` を持つ。`Intl.Segmenter` を持たない環境は v0.1 の対象外とし、設計では代わりの数え方を作らない
- テストの環境:
  - Node.js は app/.nvmrc の版（24）を使う。この版の公式のビルドは `Intl.Segmenter` と full ICU を持つ
  - app/vite.config.ts の `environment` は `jsdom`、`include` は `src/**/*.test.ts`（と `tests/**/*.test.ts`）。この機能のテストは `src/**/*.test.ts` に合う場所に置く

## ファイルの分け方

| ファイル | 中身 |
|---|---|
| app/src/features/charcount/countGraphemes.ts | 文字列の文字数を返す関数（DES-01） |
| app/src/features/charcount/format.ts | 上限 `LIMIT = 140` と、表示する文字列を作る関数（DES-02） |
| app/src/features/charcount/mountCharCounter.ts | 入力欄と表示を作り、更新する（DES-03・DES-04） |
| app/src/main.ts | `document.querySelector('#app')` で root を探し、`mountCharCounter` を呼ぶだけ（今の仮の中身は置き換える） |

## CHARCOUNT-DES-01 文字数の数え方

- 満たすもの: CHARCOUNT-REQ-01, CHARCOUNT-REQ-02, CHARCOUNT-AC-01-4, CHARCOUNT-AC-01-5, CHARCOUNT-AC-01-6, CHARCOUNT-AC-01-7
- 置き場所: app/src/features/charcount/countGraphemes.ts
- 振る舞い:
  - `countGraphemes(text: string): number` を公開する。DOM に触らない純粋な関数とする
  - `new Intl.Segmenter(undefined, { granularity: 'grapheme' })` の `segment(text)` の要素の数を返す。Segmenter はモジュールで 1 つだけ作り、使い回す
  - 期待する結果（単体テストの入力にそのまま使う）:

| 入力 | 結果 |
|---|---|
| `''` | 0 |
| `'abc'` | 3 |
| `'👍🏽'`（U+1F44D U+1F3FD） | 1 |
| `'👨‍👩‍👧'`（U+1F468 U+200D U+1F469 U+200D U+1F467） | 1 |
| `'が'` | 1 |
| `'a b\n'` | 4 |
| `'\r\n'` | 1（UAX #29 の GB3。textarea の値は改行が `\n` になるので、通常は出ない） |

- 失敗のとき: 「前提」の対象の環境（`Intl.Segmenter` がある環境）では、どの文字列を与えても例外を投げない。対象外の環境での振る舞いは約束しない

## CHARCOUNT-DES-02 表示する文字列

- 満たすもの: CHARCOUNT-REQ-01, CHARCOUNT-REQ-02, CHARCOUNT-AC-01-1, CHARCOUNT-AC-01-2, CHARCOUNT-AC-01-3, CHARCOUNT-AC-01-4, CHARCOUNT-AC-01-5, CHARCOUNT-AC-01-6, CHARCOUNT-AC-01-7, CHARCOUNT-AC-01-8, CHARCOUNT-AC-01-9, CHARCOUNT-AC-01-10, CHARCOUNT-AC-02-1, CHARCOUNT-AC-02-2, CHARCOUNT-AC-02-3, CHARCOUNT-AC-02-4, CHARCOUNT-AC-02-5, CHARCOUNT-AC-03-1（どれも、この DES の文字列で表示を判定する）
- 置き場所: app/src/features/charcount/format.ts
- 振る舞い:
  - `LIMIT = 140` を定数として公開する
  - `formatCount(count: number): string` は `` `${count} / ${LIMIT}` `` を返す（半角数字、`/` の前後に半角空白 1 つ、ほかの文字なし）
  - `formatWarning(count: number): string | null` は、`count > LIMIT` のとき `` `上限を ${count - LIMIT} 文字超えています` ``、それ以外は `null` を返す

| count | formatCount | formatWarning |
|---|---|---|
| 0 | `0 / 140` | null |
| 140 | `140 / 140` | null |
| 141 | `141 / 140` | `上限を 1 文字超えています` |
| 142 | `142 / 140` | `上限を 2 文字超えています` |

- 失敗のとき: なし（数値の整形だけ）

## CHARCOUNT-DES-03 入力欄と表示の更新

- 満たすもの: CHARCOUNT-REQ-01, CHARCOUNT-REQ-02, CHARCOUNT-REQ-03, CHARCOUNT-AC-01-1, CHARCOUNT-AC-01-2, CHARCOUNT-AC-01-3, CHARCOUNT-AC-01-4, CHARCOUNT-AC-01-5, CHARCOUNT-AC-01-6, CHARCOUNT-AC-01-7, CHARCOUNT-AC-01-8, CHARCOUNT-AC-01-9, CHARCOUNT-AC-01-10, CHARCOUNT-AC-02-1, CHARCOUNT-AC-02-2, CHARCOUNT-AC-02-3, CHARCOUNT-AC-02-4, CHARCOUNT-AC-02-5, CHARCOUNT-AC-03-1
- 置き場所: app/src/features/charcount/mountCharCounter.ts, app/src/main.ts
- 振る舞い:
  - `mountCharCounter(root: HTMLElement): void` は、`root` の子要素を次の 3 つで置き換える（`root.replaceChildren(...)`）。`root` に前からあった子要素は残らない。同じ `root` に 2 回呼んでも、中にあるのは最後に作った 1 組だけになる

| 部品 | 要素 | テストでの探し方 |
|---|---|---|
| 入力欄 | `<textarea>`（`aria-label="本文"`）。複数行と改行の入力はこの部品で満たす | `getByRole('textbox', { name: '本文' })` |
| 文字数 | `<p data-testid="charcount-count">` | `getByTestId('charcount-count')` の `textContent` |
| 警告 | `<p data-testid="charcount-warning">` | `queryByText(/^上限を/)` |

  - 作った直後に 1 回更新する。空の入力欄で「0 / 140」と表示され、警告はない
  - 更新は、textarea の `input` イベントの処理の中で、同期的に行う（`requestAnimationFrame`・`setTimeout`・`Promise` を挟まない）。テストでは、入力の操作のあとに待たずに表示を読んで判定できる
  - 1 回の更新でやること: `count = countGraphemes(textarea.value)` → 文字数の `textContent = formatCount(count)` → `formatWarning(count)` が文字列なら警告の `textContent` にそれを入れて `hidden = false`、`null` なら `textContent = ''` にして `hidden = true`
  - 警告がない状態では、警告の要素の文字列は空なので、`/^上限を/` に一致する要素は DOM にない
- IME で変換中の文字:
  - 変換中も、ブラウザは textarea の値を変換中の文字列に変え、`input` イベント（`isComposing: true`）を出す。この `input` も無視せず、上と同じ更新をする（`isComposing` で処理を分けない。`compositionstart`・`compositionend` は聞かない）
  - これで CHARCOUNT-AC-01-8・CHARCOUNT-AC-01-10・CHARCOUNT-AC-02-5 を満たす
- ドラッグとブラウザの自動入力（受入基準で確かめない）:
  - 特別な処理はしない。ブラウザがこれらで `input` イベントを出せば、ほかの入力と同じに数え直す。出さないブラウザでの表示のずれは v0.1 では扱わない
- main.ts: `document.querySelector('#app')` で root を探す。見つかれば `mountCharCounter(root)` を呼ぶ
- 失敗のとき: `document.querySelector('#app')` が `null` なら、`main.ts` は何もせずに終える（例外を投げない）

## CHARCOUNT-DES-04 入力を制限しない

- 満たすもの: CHARCOUNT-REQ-03, CHARCOUNT-AC-03-1, CHARCOUNT-AC-01-9, CHARCOUNT-AC-02-2
- 置き場所: app/src/features/charcount/mountCharCounter.ts
- 振る舞い:
  - textarea に `maxlength` を付けない
  - `beforeinput`・`paste`・`keydown` を聞かず、`preventDefault` をしない。`input` の処理でも `textarea.value` を書き換えない
  - よって、上限を超える貼り付けも切り詰めず、拒否もせず、そのまま入る。超えた分は DES-03 の警告で示すだけ
- 失敗のとき: なし

## 選んだ技術

| 決めたこと | 理由 | 選ばなかった案 |
|---|---|---|
| 書記素は `Intl.Segmenter`（grapheme）で数える | 標準の API で UAX #29 の extended grapheme cluster を返し、依存を増やさない | `Array.from` / `[...str]`（コードポイント数で、👍🏽・👨‍👩‍👧・か+濁点が 1 にならない）、`grapheme-splitter` などのライブラリ（依存が増え、更新が止まっているものがある） |
| テストでも同じ `Intl.Segmenter` を使う | `Intl` は jsdom ではなく Node.js が持つもので、Vitest + jsdom でも本物が動く。Node.js の公式のビルドは ICU を全部持つので、DES-01 の表の結果はブラウザと同じになる | jsdom 用に別の数え方を差し込む（本番と違うものを確かめることになる） |
| 入力欄は `<textarea>` | 何もせずに改行を入力でき、値の改行は `\n` にそろう | `contenteditable`（値の取り方と改行の表し方がブラウザで違う）、`<input>`（改行を入力できない） |
| 更新は `input` イベントで同期的に行う | キー入力・削除・貼り付け・IME の変換中のどれでも出るので、1 か所で済む。同期なのでテストで待たずに判定できる | `keyup`（貼り付けや IME を取りこぼす）、`compositionend` を待つ（変換中を数えられない） |
| フレームワークを使わず、DOM を直接操作する | 部品が 3 つだけで、状態は textarea の値だけ | React など（この規模では依存とビルドが重くなる） |

## テストの方針

- テストは `app/src/features/charcount/` の下に `*.test.ts` で置く（「前提」の `include` に合う）
- テスト用の依存: `@testing-library/dom` はもう入っている。`@testing-library/user-event` は、テストの担当が app/package.json と app/package-lock.json の `devDependencies` に足す（置き場所: app/package.json, app/package-lock.json）
- 単体（Vitest + jsdom）で確かめる:
  - DES-01 の表を `countGraphemes` に、DES-02 の表を `formatCount`・`formatWarning` に直接与えて確かめる
  - 受入基準は、`mountCharCounter` で作った DOM に Testing Library（`@testing-library/dom` と `@testing-library/user-event`）で操作して確かめる

| 受入基準 | 方法 | 操作 |
|---|---|---|
| AC-01-1, AC-02-4 | 単体 | 作った直後に表示を読む |
| AC-01-2 | 単体 | `user.type(textarea, 'abc')` |
| AC-01-3 | 単体 | 'abc' のあと `user.type(textarea, '{Backspace}')` |
| AC-01-4, AC-01-6, AC-01-7 | 単体 | `user.type` でその文字列を入力する（user-event はコードポイントごとに入れるので、途中の状態も `input` を出す。最後の表示を判定する） |
| AC-01-5 | 単体 | `user.type(textarea, 'a b{Enter}')`（textarea なので `{Enter}` で `\n` が入る） |
| AC-01-9 | 単体 | `user.click(textarea)` のあと `user.paste('abc')` |
| AC-01-8, AC-01-10, AC-02-5 | 単体（IME の模擬） | user-event は IME を扱えないので、`fireEvent.compositionStart` → `textarea.value` に変換中の文字列（'かんじ'、次に '漢字'。AC-02-5 は 'a'×139 + 'かな'）を入れる → `fireEvent.input(textarea, { isComposing: true, inputType: 'insertCompositionText' })` の順に出し、`compositionend` を出さずに表示を読む |
| AC-02-1 | 単体 | 'a'×140 を `user.paste` で入れる（`user.type` で 140 回打つと遅いため。どちらも `input` を出す） |
| AC-02-2 | 単体 | 'a'×141 を `user.paste` で入れる |
| AC-02-3 | 単体 | 'a'×141 のあと `user.type(textarea, '{Backspace}')` |
| AC-03-1 | 単体 | 'a'×141 を入れ、カーソルを末尾に置いて `user.type(textarea, 'b')`。そのあと `textarea.value` と表示を読み、CHARCOUNT-AC-03-1 の期待する結果と比べる |

- E2E で確かめる受入基準: なし（v0.1）。IME の実機での振る舞いは「懸念」に書く
- テスト環境に `Intl.Segmenter` があることを、DES-01 の単体テストの前提として 1 つ確かめる（ない環境で、数え方の誤りと見分けがつくように）

## 懸念

- AC-01-8・AC-01-10・AC-02-5 は、単体テストでは IME のイベントを模擬するだけで、本物の IME で「入力欄に出ている文字列」が textarea の値になっているかは確かめられない。本物で確かめるなら E2E（Playwright で Chromium の CDP `Input.imeSetComposition` を使うなど）が要るが、E2E の環境があるかは今回の読むものに含まれず、確かめていない
- ブラウザの自動入力で `input` イベントを出さないものがあると、表示が古いままになる。v0.1 の対象外と plan にあるので、設計では手当てしていない
