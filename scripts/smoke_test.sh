#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR=$(dirname "$(dirname "$0")")
BASE_URL="http://localhost:3000"
COOKIE_FILE="/tmp/vibe_smoke_cookies"
TEST_DB="$ROOT_DIR/data/vibe_smoke.db"

echo "Starting smoke test..."
# ensure no leftover cookie
rm -f "$COOKIE_FILE"
# use a fresh DB file to not clash with dev DB
rm -f "$TEST_DB"
# create DB by running migrations in a node one-liner
ROOT_DIR_ABS=$(cd "$ROOT_DIR" && pwd)
ROOT_DIR_ABS=${ROOT_DIR_ABS}
node "$(dirname "$0")/run_migrations.js" "$TEST_DB"

# start server pointing to smoke DB
node "$(dirname "$0")/start_server.js" "$TEST_DB" &
SERVER_PID=$!
sleep 0.8
trap 'kill $SERVER_PID || true; rm -f "$COOKIE_FILE"' EXIT

# register
curl -sS -c "$COOKIE_FILE" -H 'Content-Type: application/json' -d '{"username":"smokeuser","password":"smokepass","displayName":"Smoke"}' "$BASE_URL/register"
# login
curl -sS -b "$COOKIE_FILE" -c "$COOKIE_FILE" -H 'Content-Type: application/json' -d '{"username":"smokeuser","password":"smokepass"}' "$BASE_URL/login"
# create post
POST_ID=$(curl -sS -b "$COOKIE_FILE" -H 'Content-Type: application/json' -d '{"content":"smoke test post"}' "$BASE_URL/posts" | node -e "process.stdin.on('data',d=>{try{console.log(JSON.parse(d.toString()).id)}catch(e){}})"
)
echo "created POST_ID=$POST_ID"
# like post
curl -sS -b "$COOKIE_FILE" -X POST "$BASE_URL/posts/$POST_ID/like"
# reply to post
REPLY_ID=$(curl -sS -b "$COOKIE_FILE" -H 'Content-Type: application/json' -d '{"content":"smoke reply","parent_post_id":'"$POST_ID"'}' "$BASE_URL/posts" | node -e "process.stdin.on('data',d=>{try{console.log(JSON.parse(d.toString()).id)}catch(e){}})"
)
echo "created REPLY_ID=$REPLY_ID"
# fetch feed
curl -sS "$BASE_URL/feed?limit=5" | sed -n '1,200p'
# fetch profile
curl -sS "$BASE_URL/users/smokeuser?limit=5" | sed -n '1,200p'

echo "Smoke test completed successfully"
