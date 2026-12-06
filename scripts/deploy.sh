#!/usr/bin/env bash
# Build dist/index.html and publish it to the server.
# Caddy serves /srv/tower-defense at https://td.101.201.237.149.sslip.io/ and http://101.201.237.149/td/
# The previous build is kept in /srv/tower-defense.prev/ for rollback.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST="${DEPLOY_HOST:-101.201.237.149}"
DIR=/srv/tower-defense
TMP=/srv/.tower-defense.upload
export PATH="$PWD/.tools/node/bin:$PATH"

node build.mjs
ssh "$HOST" "mkdir -p $DIR $DIR.prev"
scp -q dist/index.html "$HOST:$TMP"
ssh "$HOST" "set -e; if [ -f $DIR/index.html ]; then cp -p $DIR/index.html $DIR.prev/index.html; fi; chmod 644 $TMP; mv $TMP $DIR/index.html"
echo "deployed: https://td.101.201.237.149.sslip.io/  (also http://101.201.237.149/td/)"
