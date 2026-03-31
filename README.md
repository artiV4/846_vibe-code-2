vibe-microblog (slice 1)

Quick start

1. Install dependencies:

```bash
npm install
```

2. Start the server:

```bash
npm start
```

3. Check health:

```bash
curl http://localhost:3000/health
```

Notes
- This slice created a minimal Express app and a local SQLite database at `data/vibe.db`.
- Next slices will add auth, endpoints, and tests.

Smoke tests

1. Run the app normally (or let the smoke script start its own server).

2. To run the smoke test script (it will start a temporary server using a fresh DB):

```bash
chmod +x scripts/smoke_test.sh
./scripts/smoke_test.sh
```

The smoke script will register a user, login, create a post, like it, reply, and fetch feed/profile to verify basic flows.
