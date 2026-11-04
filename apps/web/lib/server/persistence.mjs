import { Domain, initialState, AppError } from '../domain.mjs';

export function persistence(store, settingsOverride = {}) {
  async function readState() {
    await store.initialize(JSON.stringify(initialState()));
    const row = await store.read();
    if (!row) throw new AppError('Kontordaten nicht verfügbar.', 503);
    return { revision: row.revision, state: JSON.parse(row.payload) };
  }
  async function mutate(operation) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const { revision, state } = await readState();
      const result = operation(new Domain(state, settingsOverride));
      const payload = JSON.stringify(state);
      if (new TextEncoder().encode(payload).length > 1_600_000) throw new AppError('Das Auftragsbuch ist zu groß. Bitte Daten exportieren und archivieren.', 409);
      if (await store.compareAndSwap(revision, payload)) return result;
    }
    throw new AppError('Der Auftrag wurde gleichzeitig geändert. Bitte erneut laden.', 409);
  }
  return { readState, mutate };
}
