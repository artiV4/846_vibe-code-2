const path = require('path');
const Database = require('better-sqlite3');
const root = path.resolve(__dirname, '..');
const dbPath = process.argv[2];
if (!dbPath) throw new Error('dbPath arg required');
const db = new Database(dbPath);
require(path.join(root, 'src', 'migrations')).runMigrations(db);
console.log('migrations run on', dbPath);
