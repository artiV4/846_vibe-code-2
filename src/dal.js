// dal.js — Data Access Layer

const crypto = require('crypto');

function now() {
  return Math.floor(Date.now() / 1000);
}

module.exports = function(db) {
  return {
    // User operations
    createUser({ username, passwordHash, displayName }) {
      const stmt = db.prepare(`INSERT INTO users (username, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)`);
      const info = stmt.run(username, passwordHash, displayName || null, now());
      return { id: info.lastInsertRowid, username, displayName };
    },

    getUserByUsername(username) {
      return db.prepare(`SELECT id, username, password_hash as passwordHash, display_name as displayName, bio, profile_image_url as profileImageUrl, created_at as createdAt FROM users WHERE username = ?`).get(username);
    },

    getUserById(id) {
      return db.prepare(`SELECT id, username, password_hash as passwordHash, display_name as displayName, bio, profile_image_url as profileImageUrl, created_at as createdAt FROM users WHERE id = ?`).get(id);
    },

    // Posts
    createPost({ authorId, content, parentPostId = null }) {
      const stmt = db.prepare(`INSERT INTO posts (author_id, content, parent_post_id, created_at) VALUES (?, ?, ?, ?)`);
      const info = stmt.run(authorId, content, parentPostId, now());
      return { id: info.lastInsertRowid, authorId, content, parentPostId };
    },

    // Composite cursor paging: cursor may be { createdAt, id }
    getPosts({ cursor = null, limit = 20, userId = null } = {}) {
      // Feed should only include top-level posts (parent_post_id IS NULL)
      limit = Number(limit) || 20;
      if (limit <= 0) limit = 20;
      let query = `SELECT p.id, p.author_id as authorId, p.content, p.parent_post_id as parentPostId, p.created_at as createdAt, u.username as authorUsername,\n  (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likeCount`;
      if (userId) query += `, (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) > 0 as liked`;
      query += ` FROM posts p JOIN users u ON p.author_id = u.id WHERE p.parent_post_id IS NULL`;
      if (!cursor) {
        query += ` ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
        return db.prepare(query).all(limit);
      }
      // Expect cursor = { createdAt, id }
      const { createdAt, id } = cursor;
      if (createdAt == null || id == null) {
        // fallback to previous behavior
        query += ` AND p.created_at < ? ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
        return db.prepare(query).all(createdAt, limit);
      }
      query += ` AND (p.created_at < ? OR (p.created_at = ? AND p.id < ?)) ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
      return db.prepare(query).all(createdAt, createdAt, id, limit);
    },

    // get posts by user with composite cursor support
    getPostsByUser({ userId, cursor = null, limit = 20 } = {}) {
      limit = Number(limit) || 20;
      if (limit <= 0) limit = 20;
      let query = `SELECT p.id, p.author_id as authorId, p.content, p.parent_post_id as parentPostId, p.created_at as createdAt, u.username as authorUsername,\n  (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likeCount`;
      if (userId) query += `, (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) > 0 as liked`;
      query += ` FROM posts p JOIN users u ON p.author_id = u.id WHERE p.author_id = ? AND p.parent_post_id IS NULL`;
      if (!cursor) {
        query += ` ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
        return db.prepare(query).all(userId, limit);
      }
      const { createdAt, id } = cursor;
      if (createdAt == null || id == null) {
        query += ` AND p.created_at < ? ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
        return db.prepare(query).all(userId, createdAt, limit);
      }
      query += ` AND (p.created_at < ? OR (p.created_at = ? AND p.id < ?)) ORDER BY p.created_at DESC, p.id DESC LIMIT ?`;
      return db.prepare(query).all(userId, createdAt, createdAt, id, limit);
    },

    getPostById(id, userId = null) {
      let query = `SELECT p.id, p.author_id as authorId, p.content, p.parent_post_id as parentPostId, p.created_at as createdAt, u.username as authorUsername,\n  (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likeCount`;
      if (userId) query += `, (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) > 0 as liked`;
      query += ` FROM posts p JOIN users u ON p.author_id = u.id WHERE p.id = ?`;
      if (userId) return db.prepare(query).get(userId, id);
      return db.prepare(query).get(id);
    },

    // Likes
    createLike({ userId, postId }) {
      try {
        const stmt = db.prepare(`INSERT INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)`);
        const info = stmt.run(userId, postId, now());
        return { id: info.lastInsertRowid, userId, postId };
      } catch (err) {
        if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          // already liked
          return null;
        }
        throw err;
      }
    },

    deleteLike({ userId, postId }) {
      const stmt = db.prepare(`DELETE FROM likes WHERE user_id = ? AND post_id = ?`);
      const info = stmt.run(userId, postId);
      return info.changes > 0;
    },

    getLikesForPost(postId) {
      const row = db.prepare(`SELECT COUNT(*) as count FROM likes WHERE post_id = ?`).get(postId);
      return row.count;
    },

    getUserLikeForPost({ userId, postId }) {
      return db.prepare(`SELECT id FROM likes WHERE user_id = ? AND post_id = ?`).get(userId, postId);
    },

    toggleLike({ userId, postId }) {
      // ensure post exists
      const post = db.prepare(`SELECT id FROM posts WHERE id = ?`).get(postId);
      if (!post) throw Object.assign(new Error('post not found'), { code: 'NOT_FOUND' });

      const tx = db.transaction((uId, pId) => {
        const existing = db.prepare(`SELECT id FROM likes WHERE user_id = ? AND post_id = ?`).get(uId, pId);
        if (existing) {
          db.prepare(`DELETE FROM likes WHERE id = ?`).run(existing.id);
        } else {
          db.prepare(`INSERT INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)`).run(uId, pId, Math.floor(Date.now() / 1000));
        }
        const row = db.prepare(`SELECT COUNT(*) as count FROM likes WHERE post_id = ?`).get(pId);
        return { liked: !existing, count: row.count };
      });

      return tx(userId, postId);
    },

    // Replies
    createReply({ authorId, content, parentPostId }) {
      // verify parent exists
      const parent = db.prepare(`SELECT id FROM posts WHERE id = ?`).get(parentPostId);
      if (!parent) throw new Error('parent post not found');
      return this.createPost({ authorId, content, parentPostId });
    },

    getRepliesForPost(postId) {
      return db.prepare(`SELECT p.id, p.author_id as authorId, p.content, p.parent_post_id as parentPostId, p.created_at as createdAt, u.username as authorUsername FROM posts p JOIN users u ON p.author_id = u.id WHERE p.parent_post_id = ? ORDER BY p.created_at ASC`).all(postId);
    }
  };
};
