const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function createParkWagers(db) {
  return {
    async save(id, verdict) {
      const insert = db.kind === 'mysql' ? 'INSERT IGNORE' : 'INSERT OR IGNORE';
      await db.run(`${insert} INTO park_wagers (id, verdict) VALUES (?, ?)`, id, verdict);
    },

    async resolve(ids, pending) {
      if (!Array.isArray(ids)) return [];
      const closed = [...new Set(ids.filter((id) => typeof id === 'string' && uuid.test(id)))].slice(0, 16)
        .filter((id) => !pending(id));
      if (!closed.length) return [];
      const records = await db.all(
        `SELECT id, verdict FROM park_wagers WHERE id IN (${closed.map(() => '?').join(',')})`, ...closed,
      );
      const verdicts = new Map(records.map(({ id, verdict }) => [id, verdict]));
      return closed.map((id) => ({ id, verdict: verdicts.get(id) ?? 'refund' }));
    },
  };
}
