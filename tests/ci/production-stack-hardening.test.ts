import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const COMPOSE_FILE = "docker/prod/docker-compose.yml";
const DOCKERFILE = "Dockerfile";
const DEPLOY_SCRIPT = "docker/server/deploy.sh";
/** The app's own image, tagged with the release: built and pushed by the release, never pulled from upstream. */
const OWN_IMAGE = "ghcr.io/softure/cockpit:${TAG}";
/** The services that run the app's image: none of them writes to its root file system. */
const READ_ONLY_SERVICES = ["app", "worker", "migrate"];

interface ComposeService {
  image?: string;
  cap_drop?: string[];
  security_opt?: string[];
  read_only?: boolean;
}

function getServices(): Record<string, ComposeService> {
  const compose = parse(readFileSync(COMPOSE_FILE, "utf8")) as { services: Record<string, ComposeService> };
  return compose.services;
}

/** An exact image: a version and the digest of its index, so a moved upstream tag cannot change what runs. */
function isPinnedImage(reference: string): boolean {
  return /@sha256:[0-9a-f]{64}$/.test(reference);
}

describe("production stack hardening", () => {
  it("finds the stack's services", () => {
    expect(Object.keys(getServices()).sort()).toEqual(["app", "migrate", "postgres", "worker"]);
  });

  it("drops every capability and forbids new privileges in every service", () => {
    const weak = Object.entries(getServices())
      .filter(
        ([, service]) =>
          JSON.stringify(service.cap_drop) !== JSON.stringify(["ALL"]) ||
          !(service.security_opt ?? []).includes("no-new-privileges:true"),
      )
      .map(([name]) => name);
    expect(weak).toEqual([]);
  });

  it("runs the app's image with a read-only root", () => {
    const writable = READ_ONLY_SERVICES.filter((name) => getServices()[name]?.read_only !== true);
    expect(writable).toEqual([]);
  });

  it("pins every upstream image of the compose file to a digest", () => {
    const floating = Object.values(getServices())
      .map((service) => service.image ?? "")
      .filter((image) => image !== OWN_IMAGE && !isPinnedImage(image));
    expect(floating).toEqual([]);
  });

  it("pins the Dockerfile's base image arguments to a digest", () => {
    const text = readFileSync(DOCKERFILE, "utf8");
    const imageArgs = [...text.matchAll(/^ARG\s+(\w*_IMAGE)=(\S+)/gm)].map((match) => match[2] ?? "");
    const fromLines = [...text.matchAll(/^FROM\s+(\S+)/gm)].map((match) => match[1] ?? "");
    expect(imageArgs.length).toBeGreaterThan(0);
    expect(imageArgs.filter((image) => !isPinnedImage(image))).toEqual([]);
    expect(fromLines.filter((image) => !image.startsWith("${") && !isPinnedImage(image))).toEqual([]);
  });

  it("pins the deploy helper image's sources to a digest", () => {
    const text = readFileSync(DEPLOY_SCRIPT, "utf8");
    const sources = [...text.matchAll(/"(?:FROM|COPY --from=)(\S+)/g)].map((match) => match[1] ?? "");
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.filter((image) => !isPinnedImage(image))).toEqual([]);
  });
});
