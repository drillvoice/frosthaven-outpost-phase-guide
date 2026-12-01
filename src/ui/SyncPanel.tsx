import { useState } from 'preact/hooks';
import type { Action } from '../state/actions';
import type { AppState } from '../state/types';
import { DEFAULT_GROUP } from '../route';
import { SyncError, loadSyncMeta, metaFor, pullRemote, pushRemote, saveSyncMeta, type SyncMeta } from '../sync/client';
import { applyShared, fingerprint, isEmptyShared, pickShared } from '../sync/shared';
import { formatDateTime as formatDate } from './util';

interface Props {
  state: AppState;
  dispatch: (a: Action) => void;
  group: string;
}

/** Push/pull the party, calendar, kept toggles, notes and log, keyed by group name. */
export function SyncPanel({ state, dispatch, group }: Props) {
  const [meta, setMeta] = useState<SyncMeta | null>(() => loadSyncMeta(group));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (group === DEFAULT_GROUP) {
    return (
      <div class="setting-block">
        <h3>Sync between devices</h3>
        <p class="meta">Pick a group name above (something unusual, like your party's name) to push and pull this group on other devices.</p>
      </div>
    );
  }

  const shared = pickShared(state);
  const changedHere = meta ? fingerprint(shared) !== meta.fingerprint : !isEmptyShared(shared);

  const remember = (m: SyncMeta) => {
    saveSyncMeta(group, m);
    setMeta(m);
  };

  const run = async (job: () => Promise<string | void>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage((await job()) ?? '');
    } catch (err) {
      setMessage(err instanceof SyncError ? err.message : `Sync failed: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const push = () =>
    run(async () => {
      let res = await pushRemote(group, { baseRevision: meta?.revision ?? null, data: shared });
      if (!res.ok) {
        const when = formatDate(res.conflict.updatedAt);
        const question = meta
          ? `Another device pushed changes to "${group}" (${when}) since this device last synced. Pull first to keep them.\n\nOverwrite them with this device's data instead?`
          : `"${group}" already has synced data (last pushed ${when}). If it's your group, pull it first. If it isn't, choose a different group name.\n\nOverwrite it with this device's data?`;
        if (!confirm(question)) return 'Nothing pushed.';
        res = await pushRemote(group, { baseRevision: meta?.revision ?? null, data: shared, force: true });
        if (!res.ok) return 'Nothing pushed.';
      }
      remember(metaFor(res.revision, res.updatedAt, shared));
      return '✓ Pushed.';
    });

  const pull = () =>
    run(async () => {
      const rec = await pullRemote(group);
      if (!rec) return `Nothing has been pushed for "${group}" yet.`;
      if (meta && rec.revision === meta.revision && !changedHere) return '✓ Already up to date.';
      if (
        changedHere &&
        !confirm(
          `Replace this device's party, calendar, kept toggles, notes and log with the copy pushed ${formatDate(rec.updatedAt)}?\n\nChanges on this device that haven't been pushed will be lost. This Outpost Phase's ticks are kept.`,
        )
      )
        return 'Nothing pulled.';
      const next = applyShared(state, rec.data);
      dispatch({ type: 'replaceState', state: next });
      remember(metaFor(rec.revision, rec.updatedAt, pickShared(next)));
      return '✓ Pulled.';
    });

  return (
    <div class="setting-block" data-testid="sync">
      <h3>Sync between devices</h3>
      <p class="meta">
        Shares the party, calendar, kept toggles, house notes and log under the group name "{group}". Each device keeps its own Outpost Phase
        ticks. On another device, switch to the same group name and pull.
      </p>
      <p class="meta" data-testid="sync-status">
        {!meta
          ? 'Not synced on this device yet.'
          : changedHere
            ? `Changes here since the last sync (${formatDate(meta.updatedAt)}). Push to share them.`
            : `✓ Matches the last sync (${formatDate(meta.updatedAt)}).`}
      </p>
      <div class="backup">
        <button type="button" class="btn" disabled={busy} onClick={() => void push()}>
          Push to sync
        </button>
        <button type="button" class="btn" disabled={busy} onClick={() => void pull()}>
          Pull from sync
        </button>
      </div>
      {message && (
        <p class="meta" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
