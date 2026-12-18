import { describe, expect, it } from 'vitest';
import { countGraphemes } from './countGraphemes';

describe('countGraphemes', () => {
  it('[CHARCOUNT-TC-17][CHARCOUNT-AC-01-4] 空文字は 0、abc は 3（Intl.Segmenter がある環境）', () => {
    expect(typeof Intl.Segmenter).toBe('function');
    expect(countGraphemes('')).toBe(0);
    expect(countGraphemes('abc')).toBe(3);
  });

  it('[CHARCOUNT-TC-18][CHARCOUNT-AC-01-4] 肌色つきの絵文字 👍🏽 は 1', () => {
    expect(countGraphemes('\u{1F44D}\u{1F3FD}')).toBe(1);
  });

  it('[CHARCOUNT-TC-19][CHARCOUNT-AC-01-6] ZWJ でつないだ絵文字は 1', () => {
    expect(countGraphemes('\u{1F468}‍\u{1F469}‍\u{1F467}')).toBe(1);
  });

  it('[CHARCOUNT-TC-20][CHARCOUNT-AC-01-7] か + 結合濁点は 1、が は 1', () => {
    expect(countGraphemes('が')).toBe(1);
    expect(countGraphemes('が')).toBe(1);
  });

  it('[CHARCOUNT-TC-21][CHARCOUNT-AC-01-5] 改行を数える。\\n は 1、\\r\\n は 1', () => {
    expect(countGraphemes('a b\n')).toBe(4);
    expect(countGraphemes('\r\n')).toBe(1);
  });
});
