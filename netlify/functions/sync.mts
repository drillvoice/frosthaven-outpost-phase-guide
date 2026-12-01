// Stores each group's shared campaign data (party, calendar, kept toggles,
// house notes, log) as one JSON blob keyed by group name. See src/sync/server.ts.
import { getStore } from '@netlify/blobs';
import { handleSync, type SyncRecord } from '../../src/sync/server';

export default async (req: Request, context: { params: Record<string, string> }) => {
  const blobs = getStore({ name: 'groups', consistency: 'strong' });
  return handleSync(req, context.params.group, {
    get: async (group) => ((await blobs.get(group, { type: 'json' })) as SyncRecord | null) ?? null,
    set: async (group, record) => void (await blobs.setJSON(group, record)),
  });
};

export const config = { path: '/api/sync/:group' };
