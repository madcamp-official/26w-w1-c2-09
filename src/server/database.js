import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export async function openDatabase() {
  if (process.env.DB_HOST) {
    const { default: mysql } = await import('mysql2/promise');
    const pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'sseudam',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'sseudam',
      dateStrings: true,
      charset: 'utf8mb4',
      connectionLimit: 8,
    });
    const schema = readFileSync(new URL('./schema.mysql.sql', import.meta.url), 'utf8');
    for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
      await pool.query(statement);
    }
    const [columns] = await pool.query('SHOW COLUMNS FROM nickname_games');
    for (const [name, definition] of [
      ['mode_id', "VARCHAR(20) NOT NULL DEFAULT 'classic'"],
      ['elapsed_ms', 'INT'],
    ]) {
      if (columns.some(({ Field }) => Field === name)) continue;
      try {
        await pool.query(`ALTER TABLE nickname_games ADD COLUMN ${name} ${definition}`);
      } catch (error) {
        if (error.code !== 'ER_DUP_FIELDNAME') throw error;
      }
    }
    const [indexes] = await pool.query("SHOW INDEX FROM nickname_games WHERE Key_name = 'idx_nickname_games_mode'");
    if (!indexes.length) {
      try {
        await pool.query('CREATE INDEX idx_nickname_games_mode ON nickname_games(mode_id, ended_at, score)');
      } catch (error) {
        if (error.code !== 'ER_DUP_KEYNAME') throw error;
      }
    }
    return {
      kind: 'mysql',
      async all(sql, ...params) {
        const [rows] = await pool.execute(sql, params);
        return rows;
      },
      async run(sql, ...params) {
        const [result] = await pool.execute(sql, params);
        return { id: result.insertId, changes: result.affectedRows };
      },
    };
  }

  const { DatabaseSync } = await import('node:sqlite');
  const databasePath = process.env.SQLITE_PATH || resolve('data/sseudam.sqlite');
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const connection = new DatabaseSync(databasePath);
  connection.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
  connection.exec(readFileSync(new URL('./schema.sqlite.sql', import.meta.url), 'utf8'));
  connection.exec('BEGIN IMMEDIATE');
  try {
    const columns = connection.prepare('PRAGMA table_info(nickname_games)').all();
    if (!columns.some(({ name }) => name === 'mode_id')) {
      connection.exec("ALTER TABLE nickname_games ADD COLUMN mode_id TEXT NOT NULL DEFAULT 'classic'");
    }
    if (!columns.some(({ name }) => name === 'elapsed_ms')) {
      connection.exec('ALTER TABLE nickname_games ADD COLUMN elapsed_ms INTEGER');
    }
    connection.exec('CREATE INDEX IF NOT EXISTS idx_nickname_games_mode ON nickname_games(mode_id, ended_at, score)');
    connection.exec('COMMIT');
  } catch (error) {
    connection.exec('ROLLBACK');
    throw error;
  }

  return {
    kind: 'sqlite',
    async all(sql, ...params) {
      return connection.prepare(sql).all(...params);
    },
    async run(sql, ...params) {
      const result = connection.prepare(sql).run(...params);
      return { id: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
  };
}
