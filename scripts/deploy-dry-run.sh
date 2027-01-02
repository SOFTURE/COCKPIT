#!/usr/bin/env bash
# The deploy dry run: everything a release does short of the owner's server. Builds the production image from the
# Dockerfile, renders .env.prod from fictional values with `softure-deploy env render` (so every name the compose file
# requires is accounted for), brings the production compose file up on a local edge network named by EDGE_NETWORK (`up --wait`: postgres
# with its roles, migrate, app and worker healthy), then asks the health and build info routes, checks the MCP
# switches reached the app and that its MCP endpoint and OAuth discovery answer through the security module, checks the observability settings reached the worker and the app,
# dry-runs the create-account ops script inside the app container, checks the grant-role ops script ships in
# it, and checks every container runs with least privilege (read-only root, no capabilities, no new privileges).
# Last it runs the server's own script (docker/server/deploy.sh) on that stack: reports through the read-only role
# softure_report, which must read the app's tables and must not write them, and a cleanup dry run on a PATH without
# Node, as on the server, so the helper image is built and reads deploy.json. Its `deploy` command stays out: it pulls
# a published image and rewrites the crontab.
# Everything it starts is removed at the end, the helper image too unless it was there before.
#
# Usage: scripts/deploy-dry-run.sh   (needs Docker with the compose plugin; CI runs it in the job deploy-dry-run)
# DRY_RUN_IMAGE_BUILT=1 skips the build and uses ghcr.io/softure/cockpit:dry-run as it is (a machine whose builder
# needs its own proxy settings builds that image itself first).
set -euo pipefail

TAG="dry-run"
IMAGE="ghcr.io/softure/cockpit"
PROJECT="cockpit-dry-run"
# Not the default softure-edge: the stack must join the network EDGE_NETWORK names.
EDGE_NETWORK="cockpit-dry-run-edge"
WORK_DIR="$(mktemp -d)"
CREATED_NETWORK=false
# The helper image deploy.sh builds on a host without Node, by the name it gives it itself.
TOOLS_IMAGE="$(sed -n 's/^TOOLS_REPOSITORY=//p' docker/server/deploy.sh):$(sed -n 's/^TOOLS_IMAGE="$TOOLS_REPOSITORY:\(.*\)"$/\1/p' docker/server/deploy.sh)"
CREATED_TOOLS_IMAGE=false

compose() {
  docker compose --project-name "$PROJECT" --file "$WORK_DIR/docker-compose.yml" --env-file "$WORK_DIR/.env.prod" "$@"
}

cleanup() {
  local status=$?
  if [ "$status" -ne 0 ] && [ -f "$WORK_DIR/.env.prod" ]; then
    compose ps --all || true
    compose logs --no-color --tail=80 || true
  fi
  if [ -f "$WORK_DIR/.env.prod" ]; then compose down --volumes --remove-orphans > /dev/null 2>&1 || true; fi
  if [ "$CREATED_NETWORK" = true ]; then docker network rm "$EDGE_NETWORK" > /dev/null 2>&1 || true; fi
  if [ "$CREATED_TOOLS_IMAGE" = true ]; then docker image rm "$TOOLS_IMAGE" > /dev/null 2>&1 || true; fi
  rm -rf "$WORK_DIR"
  exit "$status"
}
trap cleanup EXIT

random_secret() { node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"; }

if [ "${DRY_RUN_IMAGE_BUILT:-}" = "1" ]; then
  echo "dry-run: use the image already built"
  docker image inspect "$IMAGE:$TAG" > /dev/null
else
  echo "dry-run: build the image"
  docker build --tag "$IMAGE:$TAG" --build-arg "SOFTURE_BUILD_COMMIT=$(git rev-parse HEAD)" .
fi

echo "dry-run: render .env.prod from fictional values"
cp -R docker/prod/. "$WORK_DIR/"
APP_HOST="cockpit.example.test" \
  EDGE_PROOF_SECRET="$(random_secret)" \
  FORGE_TOKEN="dry-run-token" \
  POSTGRES_PASSWORD="$(random_secret)" \
  SOFTURE_APP_PASSWORD="$(random_secret)" \
  SOFTURE_MIGRATOR_PASSWORD="$(random_secret)" \
  MCP_ALLOW_WRITES="0" \
  MCP_DIAGNOSTICS="1" \
  GRAFANA_URL="https://grafana.example.test" \
  GRAFANA_TOKEN="dry-run-grafana-token" \
  GRAFANA_LOGS_DATASOURCE_UID="dry-run-logs" \
  ROUTINE_TOKEN_SECRET="$(random_secret)" \
  UBICLOUD_API_TOKEN="dry-run-ubicloud-token" \
  UBICLOUD_PROJECT_ID="dry-run-project" \
  OTEL_EXPORTER_OTLP_ENDPOINT="http://127.0.0.1:4318" \
  OTEL_EXPORTER_OTLP_HEADERS="Authorization=Basic%20ZHJ5LXJ1bg==" \
  EDGE_NETWORK="$EDGE_NETWORK" \
  npx --no-install softure-deploy env render --compose=docker/prod/docker-compose.yml --out="$WORK_DIR/.env.prod"
# deploy.sh writes the release tag into .env.prod on the server; the dry run does the same.
printf 'TAG=%s\n' "$TAG" >> "$WORK_DIR/.env.prod"

if ! docker network inspect "$EDGE_NETWORK" > /dev/null 2>&1; then
  docker network create "$EDGE_NETWORK" > /dev/null
  CREATED_NETWORK=true
fi

echo "dry-run: start the production stack"
compose config --quiet
echo "dry-run: the stack joins the edge network EDGE_NETWORK names"
CONFIG="$(compose config --format json)"
node -e '
const config = JSON.parse(process.argv[1]);
const expected = process.argv[2];
const network = config.networks?.edge?.name;
const label = (config.services?.app?.labels ?? {})["traefik.docker.network"];
if (network !== expected || label !== expected) throw new Error(`edge network ${network}, label ${label}, expected ${expected}`);
console.log(`edge network: ${network}`);
' "$CONFIG" "$EDGE_NETWORK"
compose up --detach --wait --wait-timeout 240

echo "dry-run: health and build info"
compose exec -T app node -e '
const expectJson = async (path, check) => {
  const response = await fetch(`http://127.0.0.1:3000${path}`);
  const body = await response.json();
  if (response.status !== 200 || !check(body)) throw new Error(`${path} answered ${response.status} ${JSON.stringify(body)}`);
  console.log(`${path}: ${JSON.stringify(body)}`);
};
await expectJson("/api/health", (body) => body.status === "ok");
await expectJson("/api/health/build", (body) => body.release === process.env.SOFTURE_RELEASE && typeof body.commit === "string");
'

echo "dry-run: the routine token secret reaches the app and the worker"
for service in app worker; do
  compose exec -T "$service" node -e '
if ((process.env.ROUTINE_TOKEN_SECRET ?? "").length < 32) throw new Error("ROUTINE_TOKEN_SECRET is missing or short");
console.log("ROUTINE_TOKEN_SECRET set");
'
done

echo "dry-run: the access to Ubicloud's billing reaches the worker only"
compose exec -T worker node -e '
if ((process.env.UBICLOUD_API_TOKEN ?? "") === "" || process.env.UBICLOUD_PROJECT_ID !== "dry-run-project") throw new Error("the Ubicloud settings are missing");
console.log("UBICLOUD_API_TOKEN and UBICLOUD_PROJECT_ID set");
'
compose exec -T app node -e 'if (process.env.UBICLOUD_API_TOKEN !== undefined) throw new Error("the app holds the Ubicloud token");'

echo "dry-run: the telemetry export settings reach the app and the worker"
for service in app worker; do
  compose exec -T "$service" node -e '
const names = ["APP_ENVIRONMENT", "OTEL_EXPORTER_OTLP_ENDPOINT", "OTEL_EXPORTER_OTLP_HEADERS", "SOFTURE_RELEASE"];
const missing = names.filter((name) => (process.env[name] ?? "") === "");
if (missing.length > 0) throw new Error(`missing telemetry settings: ${missing.join(", ")}`);
console.log(`${names.length} telemetry settings set`);
'
done

echo "dry-run: the MCP switches reach the app; the endpoint and its OAuth discovery answer"
compose exec -T app node -e '
if (process.env.MCP_ALLOW_WRITES !== "0" || process.env.MCP_DIAGNOSTICS !== "1") {
  throw new Error(`MCP switches are ${process.env.MCP_ALLOW_WRITES ?? "unset"}, ${process.env.MCP_DIAGNOSTICS ?? "unset"}`);
}
// As the router sends it: the edge proof and a client address (a documentation range), or the security module refuses.
const headers = { "X-Softure-Edge-Proof": process.env.EDGE_PROOF_SECRET, "CF-Connecting-IP": "203.0.113.10" };
const discovery = await fetch("http://127.0.0.1:3000/.well-known/oauth-protected-resource/api/mcp", { headers });
const resource = await discovery.json();
if (discovery.status !== 200 || resource.resource !== `${process.env.APP_ORIGIN}/api/mcp`) {
  throw new Error(`discovery answered ${discovery.status} ${JSON.stringify(resource)}`);
}
const call = await fetch("http://127.0.0.1:3000/api/mcp", {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
});
const challenge = call.headers.get("www-authenticate") ?? "";
if (call.status !== 401 || !challenge.includes("mcp:read")) {
  throw new Error(`/api/mcp without a token answered ${call.status} ${challenge}`);
}
// MCP_ALLOW_WRITES=0 above: the challenge asks for read access only.
if (challenge.includes("mcp:write")) throw new Error(`writes are still offered: ${challenge}`);
console.log(`MCP: discovery names ${resource.resource}; a call without a token answers 401, read only`);
'

echo "dry-run: the observability settings reach the worker (the scan) and the app (the Monitoring tab, MON-1)"
for service in worker app; do
  compose exec -T "$service" node -e '
if (process.env.GRAFANA_URL !== "https://grafana.example.test" || (process.env.GRAFANA_TOKEN ?? "") === "") {
  throw new Error(`observability settings are ${process.env.GRAFANA_URL ?? "unset"}, token ${process.env.GRAFANA_TOKEN ? "set" : "unset"}`);
}
if (process.env.GRAFANA_LOGS_DATASOURCE_UID !== "dry-run-logs") {
  throw new Error(`the logs data source is ${process.env.GRAFANA_LOGS_DATASOURCE_UID ?? "unset"}`);
}
console.log(`${process.argv[1]}: GRAFANA_URL, GRAFANA_TOKEN and GRAFANA_LOGS_DATASOURCE_UID set`);
' "$service"
done

echo "dry-run: create-account ops script (dry run, nothing written)"
compose exec -T app node ops/create-account.mjs --email=owner@example.com

echo "dry-run: grant-role ops script ships in the image (the owner step after create-account)"
compose exec -T app test -f ops/grant-role.mjs

echo "dry-run: every container runs with least privilege (read-only root for the app's image, no capabilities)"
for service in app worker migrate postgres; do
  container="$(compose ps --all --quiet "$service")"
  docker inspect --format '{{.Name}} {{.HostConfig.ReadonlyRootfs}} {{json .HostConfig.CapDrop}} {{json .HostConfig.SecurityOpt}}' "$container" |
    node -e '
const [name, readOnly, capDrop, securityOpt] = require("node:fs").readFileSync(0, "utf8").trim().split(" ");
const service = process.argv[1];
if (!JSON.parse(capDrop ?? "null")?.includes("ALL")) throw new Error(`${service} keeps its capabilities: ${capDrop}`);
if (!JSON.parse(securityOpt ?? "null")?.includes("no-new-privileges:true")) throw new Error(`${service} may gain privileges`);
if (service !== "postgres" && readOnly !== "true") throw new Error(`${service} has a writable root`);
console.log(`${name}: read-only root ${readOnly}, cap_drop ${capDrop}, ${securityOpt}`);
' "$service"
done
compose exec -T app sh -c 'if touch /app/probe 2>/dev/null; then echo "the app root is writable" >&2; exit 1; fi; touch /tmp/probe /app/.next/cache/probe'
compose exec -T worker sh -c 'if touch /app/probe 2>/dev/null; then echo "the worker root is writable" >&2; exit 1; fi; touch /tmp/probe'
docker inspect --format '{{.State.ExitCode}}' "$(compose ps --all --quiet migrate)" | grep -qx 0

# The server's script next to the stack's files, as a release installs it; its compose calls find this stack by name.
cp docker/server/deploy.sh deploy.json "$WORK_DIR/"
server_script() {
  local command="$1"
  shift
  env COMPOSE_PROJECT_NAME="$PROJECT" SSH_ORIGINAL_COMMAND="$command" "$@" bash "$WORK_DIR/deploy.sh"
}

echo "dry-run: a report reads the app's tables as the read-only role softure_report, on every run"
REPORT_SQL="SELECT 'report|' || current_user || '|' || :'label' || '|' || (SELECT count(*) FROM projects.repositories) || '|' || (SELECT count(*) FROM adapters.reads);"
for label in first second; do
  report="$(server_script "report --label=$label" <<< "$REPORT_SQL")"
  if ! grep -qF "report|softure_report|$label|0|0" <<< "$report"; then
    echo "dry-run: the $label report answered: $report" >&2
    exit 1
  fi
done
echo "softure_report reads projects.repositories and adapters.reads"

echo "dry-run: a report cannot write, even with its read-only transaction switched off"
write_status=0
write_output="$(server_script report 2>&1 <<< "SET TRANSACTION READ WRITE; DELETE FROM projects.repositories;")" || write_status=$?
if [ "$write_status" -eq 0 ] || ! grep -qF "permission denied for table repositories" <<< "$write_output"; then
  echo "dry-run: a writing report ended with $write_status: $write_output" >&2
  exit 1
fi
echo "refused: permission denied for table repositories"

echo "dry-run: a host without Node builds the helper image and reads deploy.json with it (cleanup, nothing removed)"
mkdir "$WORK_DIR/host-bin"
for tool in /usr/bin/* /bin/*; do
  case "${tool##*/}" in
    node | nodejs | npm | corepack | npx) ;;
    *) ln -sf "$tool" "$WORK_DIR/host-bin/" ;;
  esac
done
ln -sf "$(command -v docker)" "$WORK_DIR/host-bin/docker"
if ! docker image inspect "$TOOLS_IMAGE" > /dev/null 2>&1; then CREATED_TOOLS_IMAGE=true; fi
cleanup_output="$(server_script cleanup PATH="$WORK_DIR/host-bin" < /dev/null)" || {
  echo "$cleanup_output" >&2
  exit 1
}
echo "$cleanup_output"
docker image inspect "$TOOLS_IMAGE" > /dev/null
for line in "step|settings|ok" "step|plan|ok|dry run, keep 5" "result|ok"; do
  if ! grep -qxF "$line" <<< "$cleanup_output"; then
    echo "dry-run: the cleanup printed no line: $line" >&2
    exit 1
  fi
done
if ! grep -q "^step|images-prune|ok|would keep " <<< "$cleanup_output"; then
  echo "dry-run: the cleanup named no image tag it would keep" >&2
  exit 1
fi

echo "dry-run: ok"
