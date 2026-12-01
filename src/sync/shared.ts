// The part of a group's state that is shared between devices: the
// long-running campaign record. The current Outpost Phase (ticks and
// per-phase toggles) stays on each device.
import type { AppState } from '../state/types';

export interface SharedData {
  party: AppState['party'];
  campaignFlags: AppState['campaignFlags'];
  houseNotes: AppState['houseNotes'];
  log: AppState['log'];
  calendar?: AppState['calendar'];
}

export function pickShared(state: AppState): SharedData {
  const { party, campaignFlags, houseNotes, log, calendar } = state;
  return { party, campaignFlags, houseNotes, log, ...(calendar ? { calendar } : {}) };
}

/** Replaces the shared parts of `state` with `shared`, keeping this device's current Outpost Phase. */
export function applyShared(state: AppState, shared: SharedData): AppState {
  const { calendar: _old, ...rest } = state;
  return {
    ...rest,
    party: shared.party ?? {},
    campaignFlags: shared.campaignFlags ?? {},
    houseNotes: shared.houseNotes ?? {},
    log: shared.log ?? {},
    ...(shared.calendar ? { calendar: shared.calendar } : {}),
  };
}

export function isSharedData(x: unknown): x is SharedData {
  if (!x || typeof x !== 'object') return false;
  const d = x as Record<string, unknown>;
  const isRec = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  return isRec(d.party) && isRec(d.campaignFlags) && isRec(d.houseNotes) && isRec(d.log) && (d.calendar === undefined || isRec(d.calendar));
}

/** JSON with sorted keys, so the same data always gives the same text. */
function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/** Short fingerprint of the shared data, to tell whether it changed since the last sync. */
export function fingerprint(shared: SharedData): string {
  const s = stableStringify(shared);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + s.length.toString(36);
}

export function isEmptyShared(shared: SharedData): boolean {
  return (
    Object.keys(shared.party).length === 0 &&
    Object.keys(shared.log).length === 0 &&
    Object.keys(shared.houseNotes).length === 0 &&
    !shared.calendar
  );
}
