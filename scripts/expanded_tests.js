#!/usr/bin/env node
const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const TEST_DB = path.join(root, 'data', 'vibe_expanded.db');
const START_SCRIPT = path.join(root, 'scripts', 'start_server.js');
const MIGRATE_SCRIPT = path.join(root, 'scripts', 'run_migrations.js');

const PORT = process.env.EXPANDED_TEST_PORT ? Number(process.env.EXPANDED_TEST_PORT) : 4000;
const BASE = `http://localhost:${PORT}`;

function log(...args) { console.log('[test]', ...args); }
let failures = 0;
function markFail(msg) { console.error('[FAIL]', msg); failures++; }

function runCurl({ method = 'GET', url, data = null, cookieFile = null, captureSetCookie = false }) {
  function shellQuote(s) { return `'${String(s).replace(/'/g, "'\\''")}'`; }
  const parts = ['curl', '-sS', '-i', '-X', shellQuote(method)];
  if (cookieFile) {
    parts.push('-b', shellQuote(cookieFile));
    parts.push('-c', shellQuote(cookieFile));
  }
  parts.push('-H', shellQuote('Content-Type: application/json'));
  if (data) parts.push('-d', shellQuote(JSON.stringify(data)));
  parts.push(shellQuote(url));
  const cmd = parts.join(' ');
  try {
    const out = execSync(cmd, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    // split headers and body
    const sep = '\r\n\r\n';
    const idx = out.indexOf(sep);
    let headerText = '';
    let bodyText = out;
    if (idx !== -1) {
      headerText = out.slice(0, idx);
      bodyText = out.slice(idx + sep.length);
    }
    // extract status from HTTP/1.1 200 ...
    const statusLine = headerText.split('\r\n')[0] || '';
    const statusMatch = statusLine.match(/\s(\d{3})\s/);
    const status = statusMatch ? Number(statusMatch[1]) : 200;
    let body = null;
    try { body = JSON.parse(bodyText); } catch (e) { body = bodyText.trim(); }
    // extract set-cookie if requested
    let setCookie = null;
    if (captureSetCookie) {
      const m = headerText.match(/Set-Cookie:\s*(.+?)\r\n/i);
      if (m) setCookie = m[1].split(';')[0];
    }
    return { status, body, setCookie, rawHeaders: headerText };
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : '';
    const idx = out.indexOf('\r\n\r\n');
    const bodyText = idx === -1 ? out : out.slice(idx + 4);
    let body = null;
    try { body = JSON.parse(bodyText); } catch (e) { body = bodyText.trim(); }
    return { status: err.status || 500, body, raw: out };
  }
}


async function fetchWithCookie(url, opts = {}, cookieJar = null) {
  opts.headers = opts.headers || {};
  if (cookieJar && cookieJar.cookie) opts.headers['cookie'] = cookieJar.cookie;
  const res = await fetch(url, opts);
  const sc = res.headers.get('set-cookie');
  if (sc) cookieJar.cookie = sc.split(';')[0];
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch (e) { body = text; }
  return { res, body };
}

(async () => {
  try {
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    // run migrations
    log('running migrations on', TEST_DB);
    const mig = spawn(process.execPath, [MIGRATE_SCRIPT, TEST_DB], { stdio: 'inherit' });
    await new Promise((r, rej) => mig.on('exit', code => code === 0 ? r() : rej(new Error('migrations failed'))));

    // start server
    log('starting server on port', PORT);
    const server = spawn(process.execPath, [START_SCRIPT, TEST_DB], {
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    server.stdout.on('data', d => process.stdout.write('[server] ' + d.toString()));
    server.stderr.on('data', d => process.stderr.write('[server] ' + d.toString()));

    // wait for health
    const deadline = Date.now() + 5000;
    let healthy = false;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${BASE}/health`);
        if (res.ok) { healthy = true; break; }
      } catch (e) { /* wait */ }
      await new Promise(r => setTimeout(r, 200));
    }
    if (!healthy) throw new Error('server did not become healthy');
    log('server healthy');

    // begin tests using curl helper and cookie file
    const cookieFile = '/tmp/expanded_tests_cookies';
    try { fs.unlinkSync(cookieFile); } catch (e) {}

    // 1. register
    log('register tuser');
    let r = runCurl({ method: 'POST', url: `${BASE}/register`, data: { username: 'tuser', password: 'secret123', displayName: 'T User' }, cookieFile });
    if (r.status !== 201) markFail('register failed: ' + JSON.stringify(r.body));

    // 2. duplicate register
    r = runCurl({ method: 'POST', url: `${BASE}/register`, data: { username: 'tuser', password: 'secret123' } });
    if (r.status !== 409) markFail('duplicate register should 409 but got ' + r.status);

    // 3. login wrong password
    r = runCurl({ method: 'POST', url: `${BASE}/login`, data: { username: 'tuser', password: 'wrong' } });
    if (r.status !== 401) markFail('wrong password should 401');

    // 4. login correct (cookie saved to cookieFile)
    r = runCurl({ method: 'POST', url: `${BASE}/login`, data: { username: 'tuser', password: 'secret123' }, cookieFile, captureSetCookie: true });
    if (r.status !== 200) markFail('login failed');

    // 5. create too-long post
    const long = 'x'.repeat(300);
    r = runCurl({ method: 'POST', url: `${BASE}/posts`, data: { content: long }, cookieFile });
    if (r.status !== 400) markFail('too-long post should be 400 but got ' + r.status + ' body=' + JSON.stringify(r.body));

    // 6. create valid post
    r = runCurl({ method: 'POST', url: `${BASE}/posts`, data: { content: 'hello world' }, cookieFile });
    if (r.status !== 201) markFail('create post failed: ' + JSON.stringify(r.body));
    const postId = r.body && r.body.id;
    if (!postId) markFail('no post id returned');

    // 7. create reply
    r = runCurl({ method: 'POST', url: `${BASE}/posts`, data: { content: 'a reply', parent_post_id: postId }, cookieFile });
    if (r.status !== 201) markFail('reply creation failed: ' + JSON.stringify(r.body));
    const replyId = r.body && r.body.id;

    // 8. reply to reply should fail (one-level)
    r = runCurl({ method: 'POST', url: `${BASE}/posts`, data: { content: 'reply to reply', parent_post_id: replyId }, cookieFile });
    if (r.status !== 400) markFail('reply to reply should be 400 but got ' + r.status + ' body=' + JSON.stringify(r.body));

    // 9. like toggle
    r = runCurl({ method: 'POST', url: `${BASE}/posts/${postId}/like`, cookieFile });
    if (r.status !== 200 || !r.body || r.body.liked !== true || r.body.count !== 1) markFail('like failed: ' + JSON.stringify(r.body));
    r = runCurl({ method: 'POST', url: `${BASE}/posts/${postId}/like`, cookieFile });
    if (r.status !== 200 || !r.body || r.body.liked !== false || r.body.count !== 0) markFail('unlike failed: ' + JSON.stringify(r.body));

    // 10. feed should not include replies
    r = runCurl({ method: 'GET', url: `${BASE}/feed?limit=20` });
    const feedJson = r.body;
    if (!Array.isArray(feedJson.posts)) markFail('feed missing posts');
    const hasReply = feedJson.posts.some(p => p.parentPostId !== null);
    if (hasReply) markFail('feed contains replies but should not');

    // 11. post detail includes replies
    r = runCurl({ method: 'GET', url: `${BASE}/posts/${postId}` });
    if (r.status !== 200) markFail('post detail failed');
    const postDetail = r.body;
    if (!Array.isArray(postDetail.replies) || postDetail.replies.length !== 1) markFail('post detail replies not found');

    // 12. profile should NOT contain replies per requirement -> test will detect if code violates this
    r = runCurl({ method: 'GET', url: `${BASE}/users/tuser?limit=50` });
    const prof = r.body;
    const profHasReply = prof.posts.some(p => p.parentPostId !== null);
    if (profHasReply) {
      console.error('\n[BUG] profile contains replies but requirement says replies should only show on post detail');
      console.error('Profile posts sample:', prof.posts.slice(0,5));
      markFail('profile contains replies');
    }

    // 13. pagination test: create several posts and verify feed pagination
    for (let i=0;i<8;i++) {
      runCurl({ method: 'POST', url: `${BASE}/posts`, data: { content: 'page post '+i }, cookieFile });
    }
    r = runCurl({ method: 'GET', url: `${BASE}/feed?limit=3` });
    const p1 = r.body;
    if (!p1.next_cursor) markFail('feed first page missing next_cursor');
    r = runCurl({ method: 'GET', url: `${BASE}/feed?cursor=${p1.next_cursor}&limit=3` });
    const p2 = r.body;
    // ensure no overlap ids
    const ids1 = new Set(p1.posts.map(x=>x.id));
    const ids2 = new Set(p2.posts.map(x=>x.id));
    const overlap = [...ids2].filter(x=>ids1.has(x));
    if (overlap.length > 0) markFail('feed pagination overlapped ids: ' + overlap.join(','));

    if (failures > 0) {
      console.error('\nCOMPLETED WITH FAILURES:', failures);
      server.kill('SIGTERM');
      process.exit(1);
    }
    log('all tests passed');
    server.kill('SIGTERM');
    process.exit(0);

  } catch (err) {
    console.error('[ERROR]', err.stack || err);
    process.exit(1);
  }
})();
