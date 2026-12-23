import { describe, expect, it } from 'vitest';
import { parseFavorites, suggestions, toggle } from './favorites.ts';

describe('favorites', () => {
  it('adds, removes and survives damaged storage', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
    expect(parseFavorites('["way/1","way/1",7]')).toEqual(['way/1']);
    for (const bad of [null, '', '{', '{"a":1}']) expect(parseFavorites(bad)).toEqual([]);
  });
  it('come first, by stable key, even after the resort list is rebuilt in another order', () => {
    const snow = (k: string) => ({ a: 5, b: 20, c: 0, d: null })[k] ?? null, first = ['a', 'b', 'c', 'd'].map((key) => ({ key }));
    expect(suggestions(['d', 'gone'], first, snow)).toEqual({ favorites: [3], popular: [1, 0] });
    expect(suggestions(['d', 'gone'], first.toReversed(), snow)).toEqual({ favorites: [0], popular: [2, 3] });
    expect(suggestions(['b'], first, snow)).toEqual({ favorites: [1], popular: [0] });
  });
});
