const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const emptyStore = { projects: [], members: [], reviews: [] };
const configuredDataPath = process.env.ROBO_DATA_PATH || path.join(__dirname, 'data', 'store.json');
const storePath = path.isAbsolute(configuredDataPath)
  ? configuredDataPath
  : path.resolve(__dirname, configuredDataPath);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to use PostgreSQL.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function queryStore(client = pool) {
  const result = await client.query(
    'SELECT collection, payload FROM robo_lab_state ORDER BY collection, created_at, id'
  );
  const store = { ...emptyStore };
  const seenIds = new Set();

  for (const row of result.rows) {
    const payloadId = row.payload && typeof row.payload.id === 'string'
      ? row.payload.id
      : `${row.collection}:${row.id}`;
    const identity = `${row.collection}:${payloadId}`;
    if (seenIds.has(identity)) continue;
    seenIds.add(identity);
    store[row.collection].push(row.payload);
  }

  return store;
}

async function replaceCollection(client, collection, items) {
  await client.query('DELETE FROM robo_lab_state WHERE collection = $1', [collection]);
  const usedIds = new Set();

  for (const [index, item] of items.entries()) {
    const baseId = typeof item.id === 'string' && item.id ? item.id : `${collection}_${index}`;
    let id = baseId;
    let duplicateNumber = 1;
    while (usedIds.has(id)) {
      id = `${baseId}_${duplicateNumber}`;
      duplicateNumber += 1;
    }
    usedIds.add(id);

    await client.query(
      `INSERT INTO robo_lab_state (collection, id, payload)
       VALUES ($1, $2, $3::jsonb)`,
      [collection, id, JSON.stringify(item)]
    );
  }
}

function readLegacyStore() {
  for (const candidatePath of [storePath, `${storePath}.bak`]) {
    if (!fs.existsSync(candidatePath)) continue;

    try {
      const store = JSON.parse(fs.readFileSync(candidatePath, 'utf8'));
      return {
        projects: Array.isArray(store.projects) ? store.projects : [],
        members: Array.isArray(store.members) ? store.members : [],
        reviews: Array.isArray(store.reviews) ? store.reviews : []
      };
    } catch (error) {
      console.error(`Unable to read legacy store ${candidatePath}: ${error.message}`);
    }
  }

  return null;
}

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS robo_lab_state (
      collection TEXT NOT NULL CHECK (collection IN ('projects', 'members', 'reviews')),
      id TEXT NOT NULL,
      payload JSONB NOT NULL,
      created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint,
      PRIMARY KEY (collection, id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS robo_lab_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [7483921]);
    const migration = await client.query(
      "SELECT 1 FROM robo_lab_migrations WHERE name = 'store-json-to-postgres'"
    );
    if (migration.rowCount > 0) {
      await client.query('COMMIT');
      return;
    }

    const legacyStore = readLegacyStore();
    const existingRows = await client.query('SELECT 1 FROM robo_lab_state LIMIT 1');
    if (existingRows.rowCount === 0 && legacyStore) {
      await replaceCollection(client, 'projects', legacyStore.projects);
      await replaceCollection(client, 'members', legacyStore.members);
      await replaceCollection(client, 'reviews', legacyStore.reviews);
      console.log(`Migrated legacy store from ${storePath} to PostgreSQL.`);
    }
    await client.query(
      "INSERT INTO robo_lab_migrations (name) VALUES ('store-json-to-postgres')"
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function readStore() {
  return queryStore();
}

async function writeStore(store) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [7483922]);
    await replaceCollection(client, 'projects', store.projects);
    await replaceCollection(client, 'members', store.members);
    await replaceCollection(client, 'reviews', store.reviews);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateStore(update) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [7483922]);
    const currentStore = await queryStore(client);
    const nextStore = await update(currentStore);
    await replaceCollection(client, 'projects', nextStore.projects);
    await replaceCollection(client, 'members', nextStore.members);
    await replaceCollection(client, 'reviews', nextStore.reviews);
    await client.query('COMMIT');
    return nextStore;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function closeDatabase() {
  await pool.end();
}

module.exports = { closeDatabase, emptyStore, initializeDatabase, readStore, updateStore, writeStore };
