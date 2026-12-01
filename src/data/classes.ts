// Class names offered as suggestions when adding a character. The
// unlockable ones are spoilers, so they're only suggested when switched on.
export const STARTING_CLASSES = ['Banner Spear', 'Blinkblade', 'Boneshaper', 'Deathwalker', 'Drifter', 'Geminate'];

export const UNLOCKABLE_CLASSES = [
  'Crashing Tide',
  'Deepwraith',
  'Frozen Fist',
  'Hive',
  'Infuser',
  'Metal Mosaic',
  'Pain Conduit',
  'Pyroclast',
  'Shattersong',
  'Snowdancer',
  'Trapper',
];

/** Suggestions for the class field: starting classes, any already in the party, and unlockables if wanted. */
export function classSuggestions(partyClasses: string[], includeUnlockable: boolean): string[] {
  const all = [...STARTING_CLASSES, ...(includeUnlockable ? UNLOCKABLE_CLASSES : []), ...partyClasses.map((c) => c.trim())];
  const seen = new Set<string>();
  return all
    .filter((c) => c && !seen.has(c.toLowerCase()) && seen.add(c.toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
}
