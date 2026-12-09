import { describe, expect, it } from 'vitest';
import { encodeQr } from './qr';

describe('encodeQr', () => {
  it('grows with the text: version 1 is 21 modules, and longer text needs a bigger grid', () => {
    expect(encodeQr('hello')).toHaveLength(21);
    expect(encodeQr('x'.repeat(100)).length).toBeGreaterThan(21);
    expect(encodeQr('x'.repeat(300)).length).toBe(69);
  });

  it('draws the three finder squares and the dark module', () => {
    const grid = encodeQr('chatqr:demo');
    const size = grid.length;
    for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      expect(grid[y][x]).toBe(true);
      expect(grid[y + 3][x + 3]).toBe(true);
      expect(grid[y + 1][x + 1]).toBe(false);
    }
    expect(grid[size - 8][8]).toBe(true);
  });

  it('is the same every time for the same text', () => {
    expect(encodeQr('chatqr:abc')).toEqual(encodeQr('chatqr:abc'));
  });

  it('refuses text that is too long', () => {
    expect(() => encodeQr('x'.repeat(400))).toThrow();
  });
});
