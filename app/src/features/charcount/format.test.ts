import { describe, expect, it } from 'vitest';
import { LIMIT, formatCount, formatWarning } from './format';

describe('format', () => {
  it('[CHARCOUNT-TC-22][CHARCOUNT-AC-01-1] 上限は 140、formatCount は「<数> / 140」', () => {
    expect(LIMIT).toBe(140);
    expect(formatCount(0)).toBe('0 / 140');
    expect(formatCount(140)).toBe('140 / 140');
    expect(formatCount(141)).toBe('141 / 140');
    expect(formatCount(142)).toBe('142 / 140');
  });

  it('[CHARCOUNT-TC-23][CHARCOUNT-AC-02-2] 140 を超えると formatWarning が超えた文字数を含む', () => {
    expect(formatWarning(141)).toBe('上限を 1 文字超えています');
    expect(formatWarning(142)).toBe('上限を 2 文字超えています');
  });

  it('[CHARCOUNT-TC-24][CHARCOUNT-AC-02-1] 140 以下では formatWarning は null', () => {
    expect(formatWarning(0)).toBeNull();
    expect(formatWarning(140)).toBeNull();
  });
});
