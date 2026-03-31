const express = require('express');
const path = require('path');
const Database = require('better-sqlite3');
const fs = require('fs');
const cookieSession = require('cookie-session');
const cors = require('cors');
const logger = require('./logger');

function wrapHandler(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (err) {
      logger.error({ err, method: req.method, url: req.originalUrl, body: req.body, userId: req.session?.userId }, 'Request processing error');
      res.status(500).json({ error: 'internal server error' });
    }
  };
}

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'vibe.db');

function ensureDataDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function initDb() {
  ensureDataDir();
  const db = new Database(DB_PATH);
  return db;
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieSession({ name: 'vibesession', keys: ['dev-key-1'], maxAge: 24 * 60 * 60 * 1000 }));

const db = initDb();
// run migrations (kept in a separate module for Slice 2)
const migrations = require('./migrations');
migrations.runMigrations(db);

const makeDal = require('./dal');
const dal = makeDal(db);
const { hashPassword, verifyPassword, makeToken } = require('./auth');

function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) return res.status(401).json({ error: 'unauthorized' });
  const user = dal.getUserById(req.session.userId);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  req.user = user;
  next();
}

app.get('/health', (req, res) => {
  logger.debug('health check');
  res.json({ status: 'ok' });
});

// Register
app.post('/register', wrapHandler((req, res) => {
  const { username, password, displayName } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  if (username.length < 3 || password.length < 6) return res.status(400).json({ error: 'username/password too short' });
  const existing = dal.getUserByUsername(username);
  if (existing) return res.status(409).json({ error: 'username taken' });
  const pwdHash = hashPassword(password);
  const user = dal.createUser({ username, passwordHash: pwdHash, displayName });
  req.session.userId = user.id;
  res.status(201).json({ id: user.id, username: user.username });
}));

// Login
app.post('/login', wrapHandler((req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  const user = dal.getUserByUsername(username);
  if (!user) return res.status(401).json({ error: 'invalid credentials' });
  if (!verifyPassword(password, user.passwordHash)) return res.status(401).json({ error: 'invalid credentials' });
  req.session.userId = user.id;
  res.json({ id: user.id, username: user.username });
}));

// Logout
app.post('/logout', wrapHandler((req, res) => {
  req.session = null;
  res.json({ ok: true });
}));

// Protected route example
app.get('/me', requireAuth, wrapHandler((req, res) => {
  res.json({ id: req.user.id, username: req.user.username, displayName: req.user.displayName });
}));

// Create post (or reply if parent_post_id provided)
app.post('/posts', requireAuth, (req, res) => {
  const { content, parent_post_id } = req.body || {};
  if (!content || typeof content !== 'string' || content.trim().length === 0) return res.status(400).json({ error: 'content required' });
  if (content.length > 256) return res.status(400).json({ error: 'content too long (max 256 chars)' });

  let parentId = null;
  if (parent_post_id !== undefined && parent_post_id !== null) {
    parentId = Number(parent_post_id);
    const parent = dal.getPostById(parentId);
    if (!parent) return res.status(400).json({ error: 'parent post not found' });
    // enforce one-level replies: parent must be a top-level post
    if (parent.parentPostId) return res.status(400).json({ error: 'cannot reply to a reply' });
  }

  const post = dal.createPost({ authorId: req.user.id, content: content.trim(), parentPostId: parentId });
  res.status(201).json({ id: post.id });
});

// GET /feed?cursor=<timestamp>&limit=<n>
app.get('/feed', (req, res) => {
  const cursorStr = req.query.cursor || null;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  let cursor = null;
  if (cursorStr) {
    const parts = cursorStr.split(':');
    if (parts.length === 2) cursor = { createdAt: Number(parts[0]), id: Number(parts[1]) };
  }
  const items = dal.getPosts({ cursor, limit: limit + 0 });
  let next_cursor = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    next_cursor = `${last.createdAt}:${last.id}`;
  }
  res.json({ posts: items, next_cursor });
});

// Toggle like
app.post('/posts/:id/like', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid post id' });
  try {
    const result = dal.toggleLike({ userId: req.user.id, postId: id });
    res.json(result);
  } catch (err) {
    if (err && err.code === 'NOT_FOUND') return res.status(404).json({ error: 'post not found' });
    throw err;
  }
});

// Get post detail + replies
app.get('/posts/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid post id' });
  const post = dal.getPostById(id);
  if (!post) return res.status(404).json({ error: 'post not found' });
  const replies = dal.getRepliesForPost(id);
  res.json({ post, replies });
});

// GET user profile + posts (infinite scroll)
app.get('/users/:username', (req, res) => {
  const username = req.params.username;
  const user = dal.getUserByUsername(username);
  if (!user) return res.status(404).json({ error: 'user not found' });
  const cursorStr = req.query.cursor || null;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  let cursor = null;
  if (cursorStr) {
    const parts = cursorStr.split(':');
    if (parts.length === 2) cursor = { createdAt: Number(parts[0]), id: Number(parts[1]) };
  }
  const posts = dal.getPostsByUser({ userId: user.id, cursor, limit });
  let next_cursor = null;
  if (posts.length === limit) {
    const last = posts[posts.length - 1];
    next_cursor = `${last.createdAt}:${last.id}`;
  }
  res.json({ user: { id: user.id, username: user.username, displayName: user.displayName, bio: user.bio, profileImageUrl: user.profileImageUrl }, posts, next_cursor });
});

app.use((err, req, res, next) => {
  logger.error({ err, method: req.method, url: req.originalUrl }, 'Unhandled middleware error');
  res.status(500).json({ error: 'internal server error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info({ port: PORT }, 'Server listening');
});
