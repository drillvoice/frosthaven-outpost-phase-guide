// Server side of sync, independent of the host so it can be unit tested.
// netlify/functions/sync.mts wires it to Netlify Blobs.
//
//   GET /api/sync/<group>  -> 200 SyncRecord | 404
//   PUT /api/sync/<group>  { baseRevision, data, force? }
//                          -> 200 { revision, updatedAt }
//                          -> 409 { revision, updatedAt } when someone else pushed since baseRevision
import { sanitizeGroup } from '../route';
import { isSharedData, type SharedData } from './shared';

export interface SyncRecord {
  revision: number;
  updatedAt: string;
  data: SharedData;
}

export interface PushBody {
  /** Revision this device last pulled or pushed; null if it has never synced this group. */
  baseRevision: number | null;
  data: SharedData;
  /** Overwrite even if someone else pushed in the meantime. */
  force?: boolean;
}

export interface RecordStore {
  get(group: string): Promise<SyncRecord | null>;
  set(group: string, record: SyncRecord): Promise<void>;
}

export const MAX_BODY_BYTES = 512 * 1024;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function handleSync(req: Request, rawGroup: string | undefined, store: RecordStore, now = () => new Date().toISOString()) {
  const group = rawGroup ?? '';
  if (!group || sanitizeGroup(group) !== group || group === 'local') return json(400, { error: 'Invalid group name' });

  if (req.method === 'GET') {
    const rec = await store.get(group);
    return rec ? json(200, rec) : json(404, { error: 'Nothing synced for this group yet' });
  }

  if (req.method === 'PUT') {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Too much data' });
    let body: PushBody;
    try {
      body = JSON.parse(text);
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
    if (!isSharedData(body?.data)) return json(400, { error: 'Not data from this app' });
    const existing = await store.get(group);
    if (existing && !body.force && existing.revision !== body.baseRevision) {
      return json(409, { revision: existing.revision, updatedAt: existing.updatedAt });
    }
    const record: SyncRecord = { revision: (existing?.revision ?? 0) + 1, updatedAt: now(), data: body.data };
    await store.set(group, record);
    return json(200, { revision: record.revision, updatedAt: record.updatedAt });
  }

  return json(405, { error: 'Method not allowed' });
}
