#!/usr/bin/env bash
# Build and publish the game and its small cloud save service.
#   dist/index.html -> /srv/tower-defense/index.html   Caddy serves it at https://td.101.201.237.149.sslip.io/
#                                                       and http://101.201.237.149/td/
#   dist/server.mjs -> /opt/cloudhold-api/server.mjs   systemd unit cloudhold-api on 127.0.0.1:8791;
#                                                       Caddy proxies /api/* (and /td/api/*) to it
# Player saves stay in /var/lib/cloudhold and are never touched by a deploy.
# The previous builds are kept in /srv/tower-defense.prev/ and /opt/cloudhold-api/server.prev.mjs for rollback.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST="${DEPLOY_HOST:-101.201.237.149}"
DIR=/srv/tower-defense
API=/opt/cloudhold-api
export PATH="$PWD/.tools/node/bin:$PATH"

node build.mjs
ssh "$HOST" "mkdir -p $DIR $DIR.prev $API"
scp -q dist/index.html "$HOST:/srv/.tower-defense.upload"
scp -q dist/server.mjs "$HOST:$API/.server.upload"
scp -q server/cloudhold-api.service "$HOST:$API/.unit.upload"
ssh "$HOST" "set -e
  # the save service first, so the new page always finds an API that understands it
  if [ -f $API/server.mjs ]; then cp -p $API/server.mjs $API/server.prev.mjs; fi
  chmod 644 $API/.server.upload && mv $API/.server.upload $API/server.mjs
  install -m 644 $API/.unit.upload /etc/systemd/system/cloudhold-api.service && rm $API/.unit.upload
  systemctl daemon-reload
  systemctl enable -q cloudhold-api
  systemctl restart cloudhold-api
  for i in \$(seq 20); do curl -fs -o /dev/null http://127.0.0.1:8791/api/health && break; sleep 0.5; done
  curl -fsS -o /dev/null http://127.0.0.1:8791/api/health || { journalctl -u cloudhold-api -n 20 --no-pager; exit 1; }
  if [ -f $DIR/index.html ]; then cp -p $DIR/index.html $DIR.prev/index.html; fi
  chmod 644 /srv/.tower-defense.upload && mv /srv/.tower-defense.upload $DIR/index.html"
echo "deployed: https://td.101.201.237.149.sslip.io/  (also http://101.201.237.149/td/)"
