const path = require('path');
const root = path.resolve(__dirname, '..');
const dbPath = process.argv[2];
if (dbPath) process.env.DB_PATH = dbPath;
const fs = require('fs');
console.log('start_server.js: PID=', process.pid, 'DB_PATH=', process.env.DB_PATH || '(none)', 'cwd=', process.cwd());
try {
	const st = fs.statSync(process.env.DB_PATH);
	console.log('start_server.js: db exists, uid=', st.uid, 'gid=', st.gid, 'mode=', (st.mode & 0o777).toString(8));
} catch (e) {
	console.log('start_server.js: db file not found yet');
}
require(path.join(root, 'src', 'index'));
