// Applies pending database migrations and exits. The Kubernetes chart runs it
// in an init container before each API pod starts. Several pods can start at
// once, so it takes a PostgreSQL advisory lock first: the pods go one at a time
// and the later ones find nothing left to do.
const { join } = require('path');
const { DataSource } = require('typeorm');

const LOCK_ID = 727274;

async function main() {
  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true',
    migrations: [join(__dirname, '..', 'dist', 'migrations', '*.js')],
  });
  await db.initialize();
  // The lock belongs to this connection, so keep it open until we are done.
  const holder = db.createQueryRunner();
  await holder.connect();
  try {
    await holder.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    const ran = await db.runMigrations({ transaction: 'each' });
    console.log(ran.length ? `Applied ${ran.length} migration(s): ${ran.map((m) => m.name).join(', ')}` : 'Database is up to date.');
  } finally {
    await holder.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => undefined);
    await holder.release();
    await db.destroy();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
