import { readFileSync } from "node:fs";
import { checkSharedHostCompose, findUnpinnedNpx } from "@softure-ai/deploy/testing";
import { describe, expect, it } from "vitest";
import { PUBLIC_PATHS } from "../../src/security/public-paths.ts";

const COMPOSE = readFileSync("docker/prod/docker-compose.yml", "utf8");
const DEPLOY_WORKFLOW = readFileSync(".github/workflows/deploy.yml", "utf8");
const DEPLOY_CONFIG: unknown = JSON.parse(readFileSync("deploy.json", "utf8"));
const SERVER_SCRIPT = readFileSync("docker/server/deploy.sh", "utf8");
const RELEASE_WORKFLOW = readFileSync(".github/workflows/release.yml", "utf8");
const LOCKFILE: unknown = JSON.parse(readFileSync("package-lock.json", "utf8"));

/** The @softure-ai/deploy version the lockfile resolves; the server script and the workflow pins follow it. */
function getLockedDeployVersion(lockfile: unknown): string {
  const packages = (lockfile as { packages?: Record<string, { version?: string }> }).packages ?? {};
  return packages["node_modules/@softure-ai/deploy"]?.version ?? "";
}

/** The commit of the `deploy@<version>` tag in SOFTURE/AI that every `uses:` pin names. */
const DEPLOY_TAG_COMMITS: Readonly<Record<string, string>> = {
  "0.7.12": "9990cb13702037cc759d684313b69b5a228e19b0",
  "0.7.13": "e33714b562d764ff7c3af155118ae0c559368b0a",
  "0.7.15": "34967a895a7454791ef2aa46b09ee5900a504dc5",
  "0.7.16": "e5e804c17da1fcabaf2b9af8b0796771ead39379",
  "0.7.17": "b7cb96553007a2b5a825c50811b0cca9516f5beb",
  "0.7.18": "677b5d598c446c8911ca12041ca1afd0bb9a75f3",
  "0.7.24": "c8b7f30ef7d162bdd316f3cf72404ea4e757dd98",
  "0.7.25": "ceec3b9274474c1c1daac072e5f232ad5f9fe82c",
  "0.7.27": "baa3bc322e8b2939b4ea2ce091e8cec218173692",
  "0.7.28": "3e6d9c3dacb8aee53ac7794e458ac306a566ac9b",
  "0.7.30": "006cba6b09292c61543dbc9d796055507f62e94d",
  "0.7.31": "ce24833d18b4e357444d22ee912337e9ca31ed40",
};

/** Names the repository variables give (`app-vars: toJSON(vars)`); `softure-host app add` sets APP_HOST. */
const VARIABLE_NAMES = ["APP_HOST"];

/** The edge network's variable: optional, the name of the shared Traefik's external network on the server. */
const EDGE_NETWORK_REFERENCE = "${EDGE_NETWORK:-softure-edge}";

/** The compose file as compose reads it with EDGE_NETWORK set to the given name, or unset (the default). */
function interpolateEdgeNetwork(compose: string, edgeNetwork?: string): string {
  return compose.replaceAll(EDGE_NETWORK_REFERENCE, edgeNetwork ?? "softure-edge");
}

/** Every name the compose file requires: `${NAME:?…}` or `${NAME?…}`, the names `softure-deploy env render` renders. */
function getRequiredNames(compose: string): string[] {
  const names = [...compose.matchAll(/\$\{([A-Z][A-Z0-9_]*):?\?/g)].map((match) => match[1] ?? "");
  return [...new Set(names)].sort();
}

/** The MCP switches (FR-13, FR-14): optional variables the app reads; empty keeps writes on and diagnostics off. */
const MCP_VARIABLE_NAMES = ["MCP_ALLOW_WRITES", "MCP_DIAGNOSTICS"];

/** The observability adapter's settings (FR-17): optional, read by the worker's scan and the app; unset, health stays off. The
 * URL and the logs data source are variables, also passed as optional secrets so a value stored as a secret still
 * reaches the worker. */
const OBSERVABILITY_SECRET_NAMES = ["GRAFANA_TOKEN", "GRAFANA_URL", "GRAFANA_LOGS_DATASOURCE_UID"];
const OBSERVABILITY_VARIABLE_NAMES = ["GRAFANA_URL", "GRAFANA_LOGS_DATASOURCE_UID"];

/** Telemetry export (@softure-ai/observability): the gateway's Authorization header is an optional secret; the endpoint
 * an optional variable, also passed as an optional secret so an endpoint stored as a secret still reaches the stack;
 * app, worker and migrate all export. */
const TELEMETRY_SECRET_NAMES = ["OTEL_EXPORTER_OTLP_HEADERS", "OTEL_EXPORTER_OTLP_ENDPOINT"];
const TELEMETRY_VARIABLE_NAMES = ["OTEL_EXPORTER_OTLP_ENDPOINT"];

/** Waking projects (CT-10): optional, the app and the worker seal and open routine tokens with it. */
const ROUTINE_SECRET_NAMES = ["ROUTINE_TOKEN_SECRET"];

/** Ubicloud's billing (FR-18): optional, only the worker asks for the invoice. */
const CI_COST_SECRET_NAMES = ["UBICLOUD_API_TOKEN", "UBICLOUD_PROJECT_ID"];

/** The locale: a variable, also passed as an optional secret so a locale stored as a secret still reaches the app. */
const LOCALE_SECRET_NAMES = ["APP_LOCALE"];
/** The further forge owners' tokens (F-6): optional, without them only FORGE_TOKEN reads. */
const FORGE_EXTRA_SECRET_NAMES = ["FORGE_EXTRA_TOKENS"];

/** The compose file's block of one service: its lines up to the next service or top-level key. */
function getServiceBlock(compose: string, service: string): string {
  const start = compose.indexOf(`\n  ${service}:\n`);
  if (start === -1) {
    throw new Error(`getServiceBlock: no service ${service} in the compose file`);
  }
  const rest = compose.slice(start + 1);
  const end = rest.slice(1).search(/\n( {2}[a-z]|[a-z])/);
  return end === -1 ? rest : rest.slice(0, end + 1);
}

/** The names the deploy step reads from the environment's secrets (`secret-names:`). */
function getSecretNames(workflow: string): string[] {
  const line = /^\s*secret-names:\s*(.+)$/m.exec(workflow)?.[1] ?? "";
  return line.trim().split(/\s+/).filter(Boolean).sort();
}

describe("the production stack", () => {
  it.each([undefined, "example-edge"])("is safe next to other apps on the host's shared edge (EDGE_NETWORK %s)", (name) => {
    const edgeNetwork = name ?? "softure-edge";
    expect(checkSharedHostCompose(interpolateEdgeNetwork(COMPOSE, name), { edgeNetwork, namePrefix: "cockpit" })).toEqual([]);
  });

  it("joins the edge network EDGE_NETWORK names, softure-edge by default, and routes through it", () => {
    expect(COMPOSE).toContain(`\n  edge:\n    name: ${EDGE_NETWORK_REFERENCE}\n    external: true\n`);
    expect(COMPOSE).toContain(`"traefik.docker.network=${EDGE_NETWORK_REFERENCE}"`);
    expect(COMPOSE.replace(/^\s*#.*$/gm, "").replaceAll(EDGE_NETWORK_REFERENCE, "")).not.toContain("softure-edge");
    expect(getSecretNames(DEPLOY_WORKFLOW)).not.toContain("EDGE_NETWORK");
  });

  it("hands every required name to the release, as a secret or a repository variable", () => {
    expect(getRequiredNames(COMPOSE)).toEqual(
      [...getSecretNames(DEPLOY_WORKFLOW).filter(
        (name) =>
          !OBSERVABILITY_SECRET_NAMES.includes(name) &&
          !TELEMETRY_SECRET_NAMES.includes(name) &&
          !LOCALE_SECRET_NAMES.includes(name) &&
          !FORGE_EXTRA_SECRET_NAMES.includes(name) &&
          !ROUTINE_SECRET_NAMES.includes(name) &&
          !CI_COST_SECRET_NAMES.includes(name),
      ), ...VARIABLE_NAMES].sort(),
    );
  });

  it("requires the app's own secrets and passes the observability's optional ones", () => {
    expect(getSecretNames(DEPLOY_WORKFLOW)).toEqual(
      [
        "EDGE_PROOF_SECRET",
        "FORGE_TOKEN",
        "POSTGRES_PASSWORD",
        "SOFTURE_APP_PASSWORD",
        "SOFTURE_MIGRATOR_PASSWORD",
        ...OBSERVABILITY_SECRET_NAMES,
        ...TELEMETRY_SECRET_NAMES,
        ...LOCALE_SECRET_NAMES,
        ...FORGE_EXTRA_SECRET_NAMES,
        ...ROUTINE_SECRET_NAMES,
        ...CI_COST_SECRET_NAMES,
      ].sort(),
    );
    for (const name of getSecretNames(DEPLOY_WORKFLOW)) {
      expect(DEPLOY_WORKFLOW).toContain(`${name}: \${{ secrets.${name} }}`);
    }
  });

  it.each(["app", "worker"])("hands the further forge tokens to the %s, optional and empty by default", (service) => {
    const block = getServiceBlock(COMPOSE, service);
    for (const name of FORGE_EXTRA_SECRET_NAMES) {
      expect(block).toContain(`\n      ${name}: \${${name}:-}\n`);
    }
  });

  it.each(["app", "worker"])("hands the routine token secret to the %s, optional and empty by default", (service) => {
    const block = getServiceBlock(COMPOSE, service);
    for (const name of ROUTINE_SECRET_NAMES) {
      expect(block).toContain(`\n      ${name}: \${${name}:-}\n`);
    }
  });

  it("hands the days after which a release is due to the app only, a variable with the default 7", () => {
    expect(getServiceBlock(COMPOSE, "app")).toContain("\n      RELEASE_DUE_DAYS: ${RELEASE_DUE_DAYS:-7}\n");
    expect(getServiceBlock(COMPOSE, "worker")).not.toContain("RELEASE_DUE_DAYS");
    expect(getSecretNames(DEPLOY_WORKFLOW)).not.toContain("RELEASE_DUE_DAYS");
  });

  it("hands the CI budget to the app and the worker, and Ubicloud's billing access to the worker only", () => {
    const [app, worker] = [getServiceBlock(COMPOSE, "app"), getServiceBlock(COMPOSE, "worker")];
    for (const block of [app, worker]) {
      expect(block).toContain("\n      CI_BUDGET_USD: ${CI_BUDGET_USD:-50}\n      CI_GITHUB_INCLUDED_USD: ${CI_GITHUB_INCLUDED_USD:-12}\n");
    }
    for (const name of CI_COST_SECRET_NAMES) {
      expect(worker).toContain(`\n      ${name}: \${${name}:-}\n`);
      expect(app).not.toContain(name);
    }
  });

  it("hands the MCP switches to the app, each optional and empty by default", () => {
    const block = getServiceBlock(COMPOSE, "app");
    for (const name of MCP_VARIABLE_NAMES) {
      expect(block).toContain(`\n      ${name}: \${${name}:-}\n`);
      expect(getSecretNames(DEPLOY_WORKFLOW)).not.toContain(name);
    }
  });

  it("hands the observability settings to the worker and the app (MON-1's live Monitoring tab), each optional and empty by default, a variable also read as a secret", () => {
    const services = [getServiceBlock(COMPOSE, "worker"), getServiceBlock(COMPOSE, "app")];
    for (const name of [...OBSERVABILITY_SECRET_NAMES, ...OBSERVABILITY_VARIABLE_NAMES]) {
      for (const block of services) {
        expect(block).toContain(`\n      ${name}: \${${name}:-}\n`);
      }
      expect(getServiceBlock(COMPOSE, "migrate")).not.toContain(name);
    }
    for (const name of OBSERVABILITY_VARIABLE_NAMES) {
      expect(getSecretNames(DEPLOY_WORKFLOW)).toContain(name);
    }
  });

  it.each(["app", "worker", "migrate"])("hands the telemetry export to the %s, optional, as production, with the release", (service) => {
    const block = getServiceBlock(COMPOSE, service);
    for (const name of new Set([...TELEMETRY_SECRET_NAMES, ...TELEMETRY_VARIABLE_NAMES])) {
      expect(block).toContain(`\n      ${name}: \${${name}:-}\n`);
    }
    expect(block).toContain("\n      APP_ENVIRONMENT: production\n");
    expect(block).toContain("\n      SOFTURE_RELEASE: ${TAG}\n");
  });

  it("names no host: the domain comes from APP_HOST at deploy time", () => {
    for (const file of [COMPOSE, DEPLOY_WORKFLOW]) {
      // The forge's public API is the one host the stack names (FORGE_API_URL's default).
      expect(file.replaceAll("https://api.github.com", "")).not.toMatch(/https:\/\/[a-z0-9-]+\.[a-z]/i);
      expect(file).not.toMatch(/Host\(`[a-z0-9.-]+`\)/i);
    }
    expect(COMPOSE).toContain("APP_ORIGIN: https://${APP_HOST:?}");
    expect(DEPLOY_WORKFLOW).toContain("app-url: https://${{ vars.APP_HOST }}");
  });

  it("backs the database up inside the postgres service, which publishes no port", () => {
    expect(DEPLOY_CONFIG).toMatchObject({ database: { access: "compose-exec" } });
  });

  it("verifies the health route and checks the build production runs", () => {
    const routes = (DEPLOY_CONFIG as { verify?: { routes?: unknown[] } }).verify?.routes ?? [];
    expect(routes).toContainEqual({ path: "/api/health", contains: ['"status":"ok"'] });
    expect(DEPLOY_WORKFLOW).toContain("build-info-path: /api/health/build");
  });

  it("verifies only routes that answer without a session, so the guard and the edge's sign-in never redirect them", () => {
    const routes = (DEPLOY_CONFIG as { verify?: { routes?: { path: string }[] } }).verify?.routes ?? [];
    const guardedPaths = routes
      .map((route) => route.path)
      .filter((path) => !PUBLIC_PATHS.some((publicPath) => path === publicPath || path.startsWith(`${publicPath}/`)));
    expect(guardedPaths).toEqual([]);
  });

  it("lists the guard's public paths as the paths that answer without a login, so the edge bypasses the same ones", () => {
    expect((DEPLOY_CONFIG as { publicPaths?: unknown }).publicPaths).toEqual([...PUBLIC_PATHS]);
  });

  it("writes every deploy run into its tag's release, so readers see the version in production", () => {
    expect(DEPLOY_WORKFLOW).toMatch(/\n {2}report:\n {4}needs: \[build, deploy\]\n {4}if: \$\{\{ always\(\) && needs\.build\.result == 'success' \}\}\n {4}permissions:\n {6}contents: write\n {4}uses: SOFTURE\/AI\/\.github\/workflows\/deploy-report\.yml@[0-9a-f]{40}\n {4}with:\n {6}tag: \$\{\{ github\.event\.release\.tag_name \|\| inputs\.tag \}\}\n/);
  });

  it("pins the deploy CLI, its tools image and every SOFTURE/AI workflow to the @softure-ai/deploy version the lockfile resolves", () => {
    const version = getLockedDeployVersion(LOCKFILE);
    expect(SERVER_SCRIPT).toContain(`DEPLOY_CLI="@softure-ai/deploy@${version}"`);
    expect(SERVER_SCRIPT).toContain(`TOOLS_IMAGE="$TOOLS_REPOSITORY:${version}-pg16"`);
    const pins = [...`${DEPLOY_WORKFLOW}\n${RELEASE_WORKFLOW}`.matchAll(/uses: SOFTURE\/AI\/\S+@([0-9a-f]{40})/g)].map((match) => match[1]);
    expect(pins.length).toBe(4);
    expect(new Set(pins)).toEqual(new Set([DEPLOY_TAG_COMMITS[version]]));
  });

  it("keeps its helper image in a repository of its own, so another app's cleanup on the host never removes it", () => {
    expect(SERVER_SCRIPT).toContain("\nTOOLS_REPOSITORY=softure-deploy-tools-cockpit\n");
    expect(SERVER_SCRIPT).not.toMatch(/\nTOOLS_REPOSITORY=softure-deploy-tools\n/);
    expect(SERVER_SCRIPT).toContain('select_tags "$TOOLS_REPOSITORY" "${TOOLS_IMAGE#*:}"');
  });

  it("rebuilds a helper image that went missing and runs the call once more, never a call fed through stdin", () => {
    expect(SERVER_SCRIPT).toContain('if [ "$status" -ne 125 ] || [ -n "$stdin" ]; then return "$status"; fi');
  });

  it("builds the helper image from the pinned Postgres 16 image, so no Alpine package can drop the client tools", () => {
    expect(SERVER_SCRIPT).toMatch(/"FROM postgres:16\.\d+-alpine@sha256:[0-9a-f]{64}"/);
    expect(SERVER_SCRIPT).toMatch(/"COPY --from=node:22\.\d+\.\d+-alpine@sha256:[0-9a-f]{64} \/usr\/local\/bin\/node \/usr\/local\/bin\/node"/);
    expect(SERVER_SCRIPT).not.toContain("apk add");
    expect(SERVER_SCRIPT).toContain('build_tools_image "nothing was restarted."');
  });

  it.each(["Dockerfile", "docker/server/deploy.sh", "scripts/deploy-dry-run.sh"])("runs every npx of %s pinned and without install scripts, or only what the app installed", (path) => {
    expect(findUnpinnedNpx(readFileSync(path, "utf8"))).toEqual([]);
  });

  it("keeps only the live and the previous image once a release is live, whatever releases.keep says", () => {
    expect(SERVER_SCRIPT).toContain('stays="$(printf \'%s\\n%s\' "$TAG" "$previous")"');
    expect(SERVER_SCRIPT).toContain("\n  begin_step images-prune\n");
  });

  it("verifies a route the app renders, not only the health route, and only public ones", () => {
    const routes = (DEPLOY_CONFIG as { verify?: { routes?: { path: string }[] } }).verify?.routes ?? [];
    expect(routes).toContainEqual({ path: "/icon", headers: { "content-type": "image/png" } });
    expect(routes.map((route) => route.path).filter((path) => !PUBLIC_PATHS.includes(path))).toEqual([]);
  });

  it("checks health every 2 s while a container starts and every 30 s afterwards, so idle checks stay cheap", () => {
    for (const [service, startPeriod] of [["worker", "30s"], ["postgres", "60s"]] as const) {
      const block = getServiceBlock(COMPOSE, service);
      expect(block).toContain("\n      interval: 30s\n");
      expect(block).toContain("\n      retries: 3\n");
      expect(block).toContain(`\n      start_period: ${startPeriod}\n`);
      expect(block).toContain("\n      start_interval: 2s\n");
    }
    expect(readFileSync("Dockerfile", "utf8")).toContain(
      "\nHEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s --retries=3 \\\n",
    );
  });
});
