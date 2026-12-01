// Browser side of sync: talks to /api/sync/<group> and remembers, per
// device, which revision it last pushed or pulled.
import type { PushBody, SyncRecord } from './server';
import { fingerprint, type SharedData } from './shared';

export interface SyncMeta {
  /** Server revision this device last pushed or pulled. */
  revision: number;
  /** When that revision was pushed. */
  updatedAt: string;
  /** Fingerprint of the shared data at that point, to spot local changes since. */
  fingerprint: string;
}

export class SyncError extends Error {}

const metaKey = (group: string) => `fh-outpost:sync:${group}`;

export function loadSyncMeta(group: string): SyncMeta | null {
  try {
    const raw = localStorage.getItem(metaKey(group));
    return raw ? (JSON.parse(raw) as SyncMeta) : null;
  } catch {
    return null;
  }
}

export function saveSyncMeta(group: string, meta: SyncMeta) {
  try {
    localStorage.setItem(metaKey(group), JSON.stringify(meta));
  } catch {
    /* ignore: worst case we warn about changes that aren't there */
  }
}

export const metaFor = (revision: number, updatedAt: string, data: SharedData): SyncMeta => ({
  revision,
  updatedAt,
  fingerprint: fingerprint(data),
});

const url = (group: string) => `/api/sync/${encodeURIComponent(group)}`;

async function call(group: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
  let res: Response;
  try {
    res = await fetch(url(group), { cache: 'no-store', ...init });
  } catch {
    throw new SyncError("Couldn't reach the sync server. Check your connection and try again.");
  }
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new SyncError("Sync isn't available on this copy of the app. It works on the Netlify-hosted site.");
  }
  return { status: res.status, body: await res.json() };
}

export async function pullRemote(group: string): Promise<SyncRecord | null> {
  const { status, body } = await call(group);
  if (status === 404) return null;
  if (status !== 200) throw new SyncError((body as { error?: string }).error ?? `Sync failed (${status})`);
  return body as SyncRecord;
}

export type PushResult =
  | { ok: true; revision: number; updatedAt: string }
  | { ok: false; conflict: { revision: number; updatedAt: string } };

export async function pushRemote(group: string, payload: PushBody): Promise<PushResult> {
  const { status, body } = await call(group, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const b = body as { revision: number; updatedAt: string; error?: string };
  if (status === 200) return { ok: true, revision: b.revision, updatedAt: b.updatedAt };
  if (status === 409) return { ok: false, conflict: { revision: b.revision, updatedAt: b.updatedAt } };
  throw new SyncError(b.error ?? `Sync failed (${status})`);
}
