// Simple test script to exercise DAL functions

const path = require('path');
const Database = require('better-sqlite3');
const migrations = require('../src/migrations');
const makeDal = require('../src/dal');

const DB_PATH = path.join(__dirname, '..', 'data', 'vibe_test.db');
const fs = require('fs');
if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

const db = new Database(DB_PATH);
migrations.runMigrations(db);
const dal = makeDal(db);

console.log('Running DAL smoke test...');

// 1. create user
const user = dal.createUser({ username: 'alice', passwordHash: 'hash1', displayName: 'Alice' });
console.log('created user', user);

// 2. get user
const fetched = dal.getUserByUsername('alice');
console.log('fetched user', fetched.username);

// 3. create post
const post = dal.createPost({ authorId: user.id, content: 'Hello world' });
console.log('created post', post.id);

// 4. get posts
const posts = dal.getPosts({ limit: 10 });
console.log('posts count', posts.length);

// 5. like post
const like = dal.createLike({ userId: user.id, postId: post.id });
console.log('created like', like ? like.id : 'already liked');

// 6. like count
console.log('likes for post', dal.getLikesForPost(post.id));

// 7. reply
const reply = dal.createReply({ authorId: user.id, content: 'reply 1', parentPostId: post.id });
console.log('created reply', reply.id);

// 8. get replies
const replies = dal.getRepliesForPost(post.id);
console.log('replies count', replies.length);

console.log('DAL smoke test done.');
