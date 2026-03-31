# Microblogging — Minimal Requirements

This file lists the minimal, actionable requirements for the microblogging web app based on the provided answers.

## Minimal feature list

- Local single-file database for all data (users, auth, posts, likes, replies).
- User registration with username + password only (no email required).
- Login / session-based authentication.
- Create text posts (max 256 characters).
- Global feed (all users) with infinite scroll.
- Like/unlike posts (idempotent toggle per user).
- Reply to posts (single level). Replies are only shown when viewing the parent post.
- View user profile and that user's posts.

## Constraints / decisions (finalized)

- Authentication: username + password stored locally (hashed). No email or OAuth.
- Feed sorting: default chronological; other sorting/options can be added later.
- Pagination: infinite scroll (cursor-based) for the feed and user timelines.
- Replies: hidden in the feed; displayed only on the post detail view.
- Post deletion/editing: not supported in v1 (future feature).
- Profile fields (bio, picture): optional.
- Likes: idempotent toggle (single endpoint or toggle behavior).
- Password reset, verification, rate-limits, and automated tests: deferred to future iterations.

## Minimal data model (required fields only)

- User: id, username (unique), password_hash, display_name (optional), bio (optional), profile_image_url (optional), created_at
- Post: id, author_id, content (<=256 chars), created_at, parent_post_id (nullable)
- Like: id, user_id, post_id, created_at
- Session: token/id, user_id, created_at, expires_at

## Minimal API surface (v1)

- POST /register — body: { username, password }
- POST /login — body: { username, password } -> session cookie or token
- POST /posts — create post (auth) { content, parent_post_id? }
- GET /feed?cursor=... — global feed (infinite scroll)
- GET /users/:username?cursor=... — user's posts (infinite scroll)
- GET /posts/:id — post detail + replies
- POST /posts/:id/like — toggle like (auth)

## Frontend — suggested minimal scope

- Purpose: a lightweight, mobile-first single-page app (SPA) that consumes the JSON API and provides the core user flows: register/login, compose post, global feed (infinite scroll), post detail with replies, like/unlike, and user profiles.
- Tech (suggested): React + Vite (or Next.js if server-side rendering desired) with TypeScript, React Query for data fetching/caching, Tailwind CSS for styling, and Playwright or Cypress for E2E acceptance tests.
- Authentication: keep server-side sessions (HTTP-only cookie). Frontend must send credentials (fetch with credentials: 'include') for auth-protected calls. No token-in-localstorage.

## Frontend UI contract (minimal components & pages)

- Auth: Register / Login forms (username, password). Successful login sets session cookie; frontend reads /me to fetch current user.
- Feed page: infinite-scroll list of top-level posts. Each post shows author, content, createdAt, like count, liked state, and reply count. Composer (create post) pinned to top or as FAB on mobile.
- Post detail page: show a single post and its replies (one-level only), reply composer, and ability to like/unlike.
- Profile page: show user metadata and the user's posts (infinite scroll). No replies included here per requirements.
- Shared UI elements: header with current user, logout; basic nav between Feed and Profile; loading and error states; toasts for transient messages.

## Frontend UX and behavior constraints

- Client must treat posts as immutable — no edit/delete flows in v1.
- Use optimistic updates for likes and post creation to improve perceived latency; reconcile with server response and roll back on error.
- Cursor-based pagination: frontend must pass/consume composite cursors (createdAt:id) provided by API.
- Accessibility: keyboard navigable, semantic markup, sufficient color contrast.

## Frontend testing & acceptance

- Unit tests: small components + utilities (e.g., cursor parsing). Use Jest + Testing Library (React Testing Library).
- End-to-end: Playwright or Cypress scripts covering: register/login, create post, like/unlike, reply, feed pagination, profile view, post detail view.
- Acceptance: running the E2E script against a local server should exercise the core flows successfully.

## Security and deployment notes

- Keep session cookie HTTP-only and SameSite=lax. Frontend should avoid reading cookie values.
- Protect against XSS by escaping any user-provided content before dangerously setting inner HTML; prefer plain text rendering.
- CORS: configure server to allow frontend origin (during development) and accept credentials.
- CSRF: using same-site cookies mitigates CSRF; consider CSRF token if the app evolves to allow cross-site forms.

## Acceptance criteria (minimal)

- Users can register and log in locally using username + password.
- Authenticated users can create posts up to 256 characters and see them in the feed and their profile.
- Feed and profile timelines load progressively via infinite scroll.
- Authenticated users can like/unlike a post once; like count reflects current state.
- Authenticated users can reply to a post; replies are visible on the post detail view.

## Assumptions

- Single-server, single-file local DB is sufficient for initial development and testing.
- No media attachments or rich content in v1 — text-only posts.

If this minimal spec matches what you want, I will produce an implementation plan (tech choices, data schema, API contracts) and then start implementing. If you'd like any small change to these minimal requirements, tell me which item to adjust.
```
