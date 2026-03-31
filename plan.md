
Slices

1) Project scaffold + local DB
- Goal: Create a runnable app skeleton and a single-file local DB (SQLite file or equivalent).
- Contract: start server -> returns 200 on GET /health; DB file exists and is connectable.
- Deliverables: package manifest, minimal server app, `GET /health`, DB file created, README with run steps.
- Acceptance: curl localhost:PORT/health -> 200. DB file created on first run.
- Edge cases: DB file permissions; handle missing DB by creating with migrations.

2) DB schema + data access layer
- Goal: Implement DB schema and simple DAL (create/read operations).
- Contract: DAL exposes functions: createUser, getUserByUsername, createPost, getPosts(cursor, limit), createLike, getLikesForPost, createReply, getRepliesForPost.
- Deliverables: migration script / schema file, DAL module with unitable functions.
- Acceptance: Run a migration -> tables exist; call DAL functions in REPL or test script and verify results in DB.
- Edge cases: unique username constraint, referential integrity for parent_post_id.

3) Authentication: register, login, sessions
- Goal: Implement username/password registration and login with hashed passwords and session cookies.
- Contract: POST /register {username,password} -> 201; POST /login {username,password} -> set session cookie.
- Deliverables: endpoints for register/login/logout, session middleware protecting auth routes.
- Acceptance: Register then login, session cookie present, protected route (e.g., POST /posts) returns 401 if no session.
- Edge cases: duplicate username, weak passwords (basic validation), stored password hashed.

4) Post creation + validation
- Goal: Create authenticated endpoint to post text (<=256 chars) and store created_at + parent_post_id nullable.
- Contract: POST /posts {content, parent_post_id?} -> 201 with post id; server rejects >256 chars.
- Deliverables: endpoint, server-side validation, content saved to DB.
- Acceptance: Authenticated POST creates post visible via DB/DAL; server rejects >256 chars with 400.
- Edge cases: empty content, parent_post_id must reference an existing post if provided.

5) Global feed (infinite scroll)
- Goal: Provide GET /feed?cursor=... returning chronological posts with cursor for infinite scroll.
- Contract: GET returns list of posts plus next_cursor (or null).
- Deliverables: feed endpoint, cursor-based paging in DAL, simple frontend list or JSON-only response.
- Acceptance: Request feed repeatedly using returned cursor to retrieve next pages; posts ordered correctly.
- Edge cases: stale cursors, no posts, very large pages (limit the size).

6) Like/unlike logic + counts
- Goal: Allow authenticated users to toggle like on a post, store one like per (user, post), return current like count and user's liked state.
- Contract: POST /posts/:id/like -> 200 { liked: true/false, count: N }.
- Deliverables: endpoint, DB unique constraint on (user_id, post_id) or toggle logic, safe concurrency (DB transaction).
- Acceptance: Liking twice results in liked=true only once; second call toggles to unlike; counts reflect state.
- Edge cases: concurrent toggles, liking nonexistent posts.

7) Replies and post detail view
- Goal: Support single-level replies stored as posts with parent_post_id; GET /posts/:id returns post + replies.
- Contract: POST /posts { content, parent_post_id } used for replies; GET /posts/:id -> { post, replies[] }.
- Deliverables: post-detail endpoint returning replies, UI or JSON-only display.
- Acceptance: Reply to a post -> reply appears on GET /posts/:id; replies do not appear in global feed (per requirement).
- Edge cases: parent deleted (not supported currently — posts cannot be deleted); parent_post_id cycles prevented.

8) User profile view
- Goal: GET /users/:username returns user metadata + their posts (infinite scroll).
- Contract: GET returns user info and posts with cursor.
- Deliverables: profile endpoint and template/JSON.
- Acceptance: Visiting profile shows posts created by that user, paged via cursor.
- Edge cases: nonexistent user (404), private fields optional.

9) End-to-end smoke tests, docs, and run instructions
- Goal: Add minimal smoke tests or scripts that verify core flows and update README.
- Contract: scripts that register a user, login, create a post, like it, reply, and fetch feed/profile.
- Deliverables: README with run + test steps, small test script or curl examples.
- Acceptance: Running smoke script completes without errors and asserts expected outcomes.

Notes on testing and progression
- Each slice is independently testable; run the acceptance steps after finishing each slice.
- Keep DAL functions small and pure to allow unit tests later.
- Use DB transactions for like toggles to avoid race conditions.
- Keep UI minimal — JSON APIs first, then a small client in a following pass if desired.


Frontend slices (recommend splitting frontend work into small, testable pieces)

10) Frontend scaffold + auth
- Goal: Create a minimal SPA scaffold (React + Vite + TypeScript) that can run locally and talk to the existing API with credentials included.
- Contract: run dev server -> app loads, can call GET /health and GET /me (unauthenticated returns 401) with fetch configured to include credentials.
- Deliverables: package.json, vite config, auth forms (register/login), basic header that shows login state.
- Acceptance: manual test: register/login via UI sets session cookie and header updates to show user.

11) Feed page + composer
- Goal: Implement feed page rendering posts with infinite scroll and a composer to create new posts.
- Contract: feed fetches GET /feed?limit=20, renders posts, composer sends POST /posts with credentials included and optimistically inserts the new post into the feed.
- Deliverables: Feed component, PostCard component, Composer component, basic styles.

12) Post detail + replies
- Goal: Implement post detail page showing post + replies and reply composer.
- Contract: GET /posts/:id returns post + replies; reply composer sends POST /posts with parent_post_id and shows the reply on success.

13) Like/unlike interactions + optimistic updates
- Goal: Implement like button with optimistic UI updates and error handling.
- Contract: POST /posts/:id/like toggles like; UI flips liked state immediately and reverts on error.

14) Profile page + pagination
- Goal: Implement profile page showing user metadata and user posts with cursor-based pagination.

15) Tests, polish, and accessibility
- Goal: Add component/unit tests and E2E tests (Playwright or Cypress) covering critical flows. Polish styles and ensure keyboard accessibility.

Notes
- Keep the frontend and backend repositories loosely coupled; the frontend should be able to run against the local backend via a configurable API_BASE environment variable.
- Prefer small, iterative PRs per slice; demo each slice with the existing smoke test harness updated to optionally run headless E2E checks.
