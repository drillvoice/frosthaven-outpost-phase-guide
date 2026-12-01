import { describe, expect, it } from 'vitest';
import { initialState, reduce } from '../state/actions';
import { handleSync, type RecordStore, type SyncRecord } from './server';
import { applyShared, fingerprint, isEmptyShared, pickShared } from './shared';

const NOW = '2026-01-01T00:00:00.000Z';

function memoryStore(): RecordStore & { data: Map<string, SyncRecord> } {
  const data = new Map<string, SyncRecord>();
  return { data, get: async (g) => data.get(g) ?? null, set: async (g, r) => void data.set(g, r) };
}

const withParty = () =>
  reduce(reduce(initialState(NOW), { type: 'addCharacter', id: 'a', name: 'Ann', className: 'Drifter' }), {
    type: 'toggleStep',
    key: 'time.mark',
  });

const put = (body: unknown) => new Request('https://x/api/sync/g', { method: 'PUT', body: JSON.stringify(body) });

describe('shared data', () => {
  it('shares the campaign record but not the current Outpost Phase', () => {
    const s = withParty();
    const shared = pickShared(s);
    expect(shared.party.a.name).toBe('Ann');
    expect(shared).not.toHaveProperty('current');
    const other = reduce(initialState(NOW), { type: 'toggleStep', key: 'ops.resolve' });
    const merged = applyShared(other, shared);
    expect(merged.party.a.name).toBe('Ann');
    expect(merged.current.checked).toEqual({ 'ops.resolve': true });
  });

  it('fingerprints ignore key order', () => {
    const a = pickShared(withParty());
    const b = { log: a.log, houseNotes: a.houseNotes, campaignFlags: a.campaignFlags, party: a.party };
    expect(fingerprint(a)).toBe(fingerprint(b));
    expect(fingerprint(a)).not.toBe(fingerprint(pickShared(initialState(NOW))));
    expect(isEmptyShared(pickShared(initialState(NOW)))).toBe(true);
    expect(isEmptyShared(a)).toBe(false);
  });
});

describe('sync server', () => {
  it('stores a push and returns it on pull', async () => {
    const store = memoryStore();
    const data = pickShared(withParty());
    expect((await handleSync(new Request('https://x'), 'g', store)).status).toBe(404);
    const res = await handleSync(put({ baseRevision: null, data }), 'g', store, () => NOW);
    expect(await res.json()).toEqual({ revision: 1, updatedAt: NOW });
    const got = await (await handleSync(new Request('https://x'), 'g', store)).json();
    expect(got).toEqual({ revision: 1, updatedAt: NOW, data });
  });

  it('flags a conflict when someone else pushed first, unless forced', async () => {
    const store = memoryStore();
    const data = pickShared(withParty());
    await handleSync(put({ baseRevision: null, data }), 'g', store);
    expect((await handleSync(put({ baseRevision: null, data }), 'g', store)).status).toBe(409);
    expect((await handleSync(put({ baseRevision: 1, data }), 'g', store)).status).toBe(200);
    expect((await handleSync(put({ baseRevision: 1, data }), 'g', store)).status).toBe(409);
    expect((await handleSync(put({ baseRevision: 1, data, force: true }), 'g', store)).status).toBe(200);
    expect(store.data.get('g')?.revision).toBe(3);
  });

  it('rejects bad group names and bad data', async () => {
    const store = memoryStore();
    const data = pickShared(withParty());
    expect((await handleSync(put({ baseRevision: null, data }), 'Bad Name', store)).status).toBe(400);
    expect((await handleSync(put({ baseRevision: null, data }), 'local', store)).status).toBe(400);
    expect((await handleSync(put({ baseRevision: null, data: { party: [] } }), 'g', store)).status).toBe(400);
    expect(store.data.size).toBe(0);
  });
});
