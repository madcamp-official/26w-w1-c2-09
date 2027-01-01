const PAGE_SIZE = 20;
const OUTFITS = new Set([0, 1, 2]);
const SOLO_MASK = 0b11111110;

export function createParkHall(db) {
  return {
    async sync(playerId, nickname, state) {
      const { coat, cleared } = state;
      if (!OUTFITS.has(coat) || !Number.isInteger(cleared) || cleared < 0 || cleared > 255) return false;

      const solo = Number((cleared & SOLO_MASK) === SOLO_MASK);
      if (!solo) {
        await db.run('UPDATE park_hall SET nickname = ?, costume = ? WHERE player_id = ?', nickname, coat, playerId);
        return true;
      }

      const insert = 'INSERT INTO park_hall (player_id, nickname, costume, buddy, solo, registered_at) VALUES (?, ?, ?, ?, ?, ?)';
      const update = db.kind === 'mysql'
        ? `ON DUPLICATE KEY UPDATE nickname = VALUES(nickname), costume = VALUES(costume),
           solo = GREATEST(solo, VALUES(solo))`
        : `ON CONFLICT(player_id) DO UPDATE SET nickname = excluded.nickname, costume = excluded.costume,
           solo = MAX(park_hall.solo, excluded.solo)`;
      await db.run(`${insert} ${update}`, playerId, nickname, coat, 0, solo, Date.now());
      return true;
    },

    async list(page, playerId) {
      const rows = await db.all(
        `SELECT player_id AS playerId, nickname, costume
         FROM park_hall WHERE solo = 1 ORDER BY registered_at DESC, player_id ASC LIMIT ? OFFSET ?`,
        PAGE_SIZE + 1, (page - 1) * PAGE_SIZE,
      );
      return {
        entries: rows.slice(0, PAGE_SIZE).map((row) => ({
          name: row.nickname, costume: row.costume, mine: row.playerId === playerId,
        })),
        hasNext: rows.length > PAGE_SIZE,
      };
    },
  };
}
