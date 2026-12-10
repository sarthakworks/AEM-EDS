#!/usr/bin/env bash
# Local WKND hybrid stack: AEM SDK author/publish, Dispatcher + edge (docker compose).
# EDS runs separately: `local-edge/dev.sh eds` (aem up in eds/, http://localhost:3000).
#
# Usage: local-edge/dev.sh <command>
#   aem-start [author|publish|all]  start the AEM SDK instances (first start unpacks the jar)
#   aem-stop  [author|publish|all]  stop them
#   eds [aem args]                   run the AEM CLI for eds/ (default: aem up on :3000), see eds_dev()
#   up | down                        start / stop the edge (:8000) and Dispatcher (:8081)
#   flush                            clear the Dispatcher cache (no flush agent locally)
#   status                           check every tier
#   smoke                            run the smoke test against the edge
#   logs                             follow edge and Dispatcher logs
#
# Environment: AEM_SDK_HOME (default .sdk at the repository root), JAVA_HOME (Java 21), EDGE_PORT, DISPATCHER_PORT
set -euo pipefail

cd "$(dirname "$0")"
SDK_HOME="${AEM_SDK_HOME:-$(cd .. && pwd)/.sdk}"
# the AEM SDK needs Java 21; JAVA_HOME wins over the java on PATH
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}$PATH"

aem_tiers() {
  case "${1:-all}" in
    author) echo "author:4502" ;;
    publish) echo "publish:4503" ;;
    all) echo "author:4502 publish:4503" ;;
    *) echo "unknown tier: $1" >&2; exit 1 ;;
  esac
}

aem_start() {
  for entry in $(aem_tiers "${1:-all}"); do
    local tier="${entry%%:*}" port="${entry##*:}" dir="${SDK_HOME}/${entry%%:*}"
    local jar="${dir}/aem-${tier}-p${port}.jar"
    if [ -x "${dir}/crx-quickstart/bin/start" ]; then
      (cd "${dir}" && CQ_PORT="${port}" CQ_RUNMODE="${tier}" CQ_JVM_OPTS="-Xmx4g -Djava.awt.headless=true" crx-quickstart/bin/start)
    elif [ -f "${jar}" ]; then
      (cd "${dir}" && nohup java -Xmx4g -Djava.awt.headless=true -jar "${jar}" -nointeractive -nobrowser > "${dir}/first-start.log" 2>&1 &)
    else
      echo "Missing ${jar}: copy the AEM SDK quickstart jar there (see docs/local-development.md)" >&2
      exit 1
    fi
    echo "${tier} starting on http://localhost:${port}"
  done
}

aem_stop() {
  for entry in $(aem_tiers "${1:-all}"); do
    local dir="${SDK_HOME}/${entry%%:*}"
    [ -x "${dir}/crx-quickstart/bin/stop" ] && (cd "${dir}" && crx-quickstart/bin/stop) || true
  done
}

# The AEM CLI only runs at the root of a git repository, and eds/ is a folder of this one.
# It runs in a disposable shadow folder outside the project instead: symlinks to everything in
# eds/ plus the throwaway git repository the CLI requires (one empty commit and an "origin" naming
# the EDS site, with pushing disabled), so edits in eds/ are live and the project itself stays a
# single repository. Files are read on every request; live reload cannot see edits through the
# symlinks, so it is off: refresh the browser after a change.
# Default: aem up against the EDS preview; any other arguments are passed to the AEM CLI, e.g.
#   dev.sh eds content clone --all --org sarthakworks --site wknd-eds
eds_dev() {
  local src dir entry
  src="$(cd ../eds && pwd)"
  dir="${EDS_DEV_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/wknd-hybrid/eds-dev}"
  mkdir -p "${dir}"
  if [ ! -d "${dir}/.git" ]; then
    git -C "${dir}" init -q -b main
    git -C "${dir}" -c user.name=aem-up -c user.email=aem-up@localhost commit -q --allow-empty -m "aem up shadow for eds/"
    git -C "${dir}" remote add origin "https://github.com/${EDS_SITE_REPO:-sarthakworks/wknd-eds}.git"
    git -C "${dir}" remote set-url --push origin "no-push: this folder only exists for aem up"
  fi
  find "${dir}" -mindepth 1 -maxdepth 1 -type l -delete
  for entry in "${src}"/* "${src}"/.hlxignore; do
    [ "$(basename "${entry}")" = node_modules ] || ln -s "${entry}" "${dir}/$(basename "${entry}")"
  done
  cd "${dir}"
  if [ $# -eq 0 ]; then
    exec aem up --no-open --no-livereload --url "${EDS_PREVIEW_URL:-https://main--wknd-eds--sarthakworks.aem.page}"
  fi
  exec aem "$@"
}

probe() {
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$2" || true)
  printf '%-34s %s  %s\n' "$1" "${code:-000}" "$2"
}

case "${1:-}" in
  aem-start) aem_start "${2:-all}" ;;
  aem-stop) aem_stop "${2:-all}" ;;
  eds) shift; eds_dev "$@" ;;
  up) docker compose up -d && echo "edge: http://localhost:${EDGE_PORT:-8000}" ;;
  down) docker compose down ;;
  flush) docker compose exec -T dispatcher sh -c 'rm -rf /mnt/var/www/html/*' && echo "Dispatcher cache cleared" ;;
  logs) docker compose logs -f ;;
  smoke) node smoke-test.mjs ;;
  status)
    probe "AEM author" "http://localhost:4502/libs/granite/core/content/login.html"
    probe "AEM publish" "http://localhost:4503/libs/granite/core/content/login.html"
    probe "EDS (aem up)" "http://localhost:3000/"
    probe "Dispatcher" "http://localhost:${DISPATCHER_PORT:-8081}/adventures.html"
    probe "Edge (shared domain)" "http://localhost:${EDGE_PORT:-8000}/__edge/health"
    ;;
  *) sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
