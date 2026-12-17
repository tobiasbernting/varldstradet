#!/usr/bin/env bash
set -euo pipefail

container=$(docker run --detach --network none --env ACCESS=open "${1:?expected an image tag}")
trap 'docker rm --force "$container" >/dev/null' EXIT

for attempt in {1..30}; do
  if docker exec "$container" wget -qO- http://127.0.0.1:8080/health; then
    docker exec "$container" sh -ec '
      wget -qO- http://127.0.0.1:8080/ > /tmp/ci-index.html
      grep -q "<script type=\"module\".*src=\"/assets/" /tmp/ci-index.html
      test -s "$MIGRATIONS_DIR/meta/_journal.json"
    '
    exit
  fi
  sleep 1
done

docker logs "$container"
exit 1
