import { fireEvent, getByRole, getByTestId, queryByText } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { mountCharCounter } from './mountCharCounter';

let root: HTMLElement;
let textarea: HTMLTextAreaElement;

function countText(): string | null {
  return getByTestId(root, 'charcount-count').textContent;
}
function warning(): HTMLElement | null {
  return queryByText(root, /^上限を/);
}
function setup() {
  return userEvent.setup();
}
// IME の模擬: 変換中の文字列を値に入れて、isComposing の input を出す（compositionend は出さない）
function compose(text: string): void {
  fireEvent.compositionStart(textarea);
  textarea.value = text;
  fireEvent.input(textarea, { isComposing: true, inputType: 'insertCompositionText' });
}

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  root = document.querySelector<HTMLElement>('#root')!;
  mountCharCounter(root);
  textarea = getByRole(root, 'textbox', { name: '本文' }) as HTMLTextAreaElement;
});

describe('mountCharCounter', () => {
  it('[CHARCOUNT-TC-01][CHARCOUNT-AC-01-1] 空のとき「0 / 140」と表示される', () => {
    expect(countText()).toBe('0 / 140');
  });

  it('[CHARCOUNT-TC-02][CHARCOUNT-AC-01-2] abc と入力すると「3 / 140」', async () => {
    await setup().type(textarea, 'abc');
    expect(countText()).toBe('3 / 140');
  });

  it('[CHARCOUNT-TC-03][CHARCOUNT-AC-01-3] abc から末尾を削除すると「2 / 140」', async () => {
    const user = setup();
    await user.type(textarea, 'abc');
    await user.type(textarea, '{Backspace}');
    expect(countText()).toBe('2 / 140');
  });

  it('[CHARCOUNT-TC-04][CHARCOUNT-AC-01-4] 👍🏽 を入力すると「1 / 140」', async () => {
    await setup().type(textarea, '\u{1F44D}\u{1F3FD}');
    expect(countText()).toBe('1 / 140');
  });

  it('[CHARCOUNT-TC-05][CHARCOUNT-AC-01-5] a, 空白, b, 改行で「4 / 140」', async () => {
    await setup().type(textarea, 'a b{Enter}');
    expect(countText()).toBe('4 / 140');
  });

  it('[CHARCOUNT-TC-06][CHARCOUNT-AC-01-6] ZWJ の絵文字を入力すると「1 / 140」', async () => {
    await setup().type(textarea, '\u{1F468}‍\u{1F469}‍\u{1F467}');
    expect(countText()).toBe('1 / 140');
  });

  it('[CHARCOUNT-TC-07][CHARCOUNT-AC-01-7] か + 結合濁点を入力すると「1 / 140」', async () => {
    await setup().type(textarea, 'が');
    expect(countText()).toBe('1 / 140');
  });

  it('[CHARCOUNT-TC-08][CHARCOUNT-AC-01-8] IME で「かんじ」が未確定のとき「3 / 140」', () => {
    compose('かんじ');
    expect(countText()).toBe('3 / 140');
  });

  it('[CHARCOUNT-TC-09][CHARCOUNT-AC-01-9] abc を貼り付けると「3 / 140」', async () => {
    const user = setup();
    await user.click(textarea);
    await user.paste('abc');
    expect(countText()).toBe('3 / 140');
  });

  it('[CHARCOUNT-TC-10][CHARCOUNT-AC-01-10] 「かんじ」から「漢字」に変換中は「2 / 140」', () => {
    compose('かんじ');
    compose('漢字');
    expect(countText()).toBe('2 / 140');
  });

  it('[CHARCOUNT-TC-11][CHARCOUNT-AC-02-1] a が 140 文字なら「140 / 140」で警告なし', async () => {
    const user = setup();
    await user.click(textarea);
    await user.paste('a'.repeat(140));
    expect(countText()).toBe('140 / 140');
    expect(warning()).toBeNull();
  });

  it('[CHARCOUNT-TC-12][CHARCOUNT-AC-02-2] a が 141 文字なら「141 / 140」と警告', async () => {
    const user = setup();
    await user.click(textarea);
    await user.paste('a'.repeat(141));
    expect(countText()).toBe('141 / 140');
    expect(warning()?.textContent).toBe('上限を 1 文字超えています');
  });

  it('[CHARCOUNT-TC-13][CHARCOUNT-AC-02-3] 141 文字から 1 文字削除すると警告が消える', async () => {
    const user = setup();
    await user.click(textarea);
    await user.paste('a'.repeat(141));
    await user.type(textarea, '{Backspace}');
    expect(countText()).toBe('140 / 140');
    expect(warning()).toBeNull();
  });

  it('[CHARCOUNT-TC-14][CHARCOUNT-AC-02-4] 空のとき「0 / 140」で警告なし', () => {
    expect(countText()).toBe('0 / 140');
    expect(warning()).toBeNull();
  });

  it('[CHARCOUNT-TC-15][CHARCOUNT-AC-02-5] a が 139 文字 + IME で「かな」変換中は「141 / 140」と警告', () => {
    textarea.value = 'a'.repeat(139);
    compose('a'.repeat(139) + 'かな');
    expect(countText()).toBe('141 / 140');
    expect(warning()?.textContent).toBe('上限を 1 文字超えています');
  });

  it('[CHARCOUNT-TC-16][CHARCOUNT-AC-03-1] 141 文字のあと b を入力すると 142 文字になり警告が出る', async () => {
    const user = setup();
    await user.click(textarea);
    await user.paste('a'.repeat(141));
    await user.type(textarea, 'b');
    expect(textarea.value).toBe('a'.repeat(141) + 'b');
    expect(countText()).toBe('142 / 140');
    expect(warning()?.textContent).toBe('上限を 2 文字超えています');
  });
});
