import { describe, expect, it } from 'vitest';
import { STARTING_CLASSES, UNLOCKABLE_CLASSES, classSuggestions } from './classes';

describe('class suggestions', () => {
  it('offers the starting classes, hiding unlockable ones unless asked', () => {
    expect(classSuggestions([], false)).toEqual([...STARTING_CLASSES].sort());
    expect(classSuggestions([], true)).toHaveLength(STARTING_CLASSES.length + UNLOCKABLE_CLASSES.length);
  });

  it('adds classes already in the party, without duplicates', () => {
    const s = classSuggestions(['Snowdancer', 'boneshaper', ' '], false);
    expect(s).toContain('Snowdancer');
    expect(s.filter((c) => c.toLowerCase() === 'boneshaper')).toHaveLength(1);
    expect(s).not.toContain('Trapper');
  });
});
