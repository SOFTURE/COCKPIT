import { connect, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createFakeForgeServer } from "../../e2e/fake-forge-server.ts";

// Node's default `keepAliveTimeout`: the fake forge used to close idle sockets after it (SOFTURE/COCKPIT#290).
const NODE_DEFAULT_KEEP_ALIVE_MS = 5_000;
const REQUEST = "POST /__runs/example-org/relay-app/7000 HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\n\r\n";

interface Connection {
  readonly socket: Socket;
  /** Resolves with the next response's head, or rejects when the socket fails or closes first. */
  readonly readResponse: () => Promise<string>;
}

function openConnection(port: number): Promise<Connection> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, "127.0.0.1");
    const pending: Array<{ resolve: (head: string) => void; reject: (error: Error) => void }> = [];
    const failAll = (error: Error): void => {
      for (const waiter of pending.splice(0)) waiter.reject(error);
    };
    socket.on("data", (chunk) => pending.shift()?.resolve(chunk.toString("utf8").split("\r\n\r\n")[0] ?? ""));
    socket.on("error", (error) => failAll(error));
    socket.on("close", () => failAll(new Error("the fake forge closed the connection")));
    socket.once("connect", () =>
      resolve({
        socket,
        readResponse: () =>
          new Promise<string>((resolveHead, rejectHead) => {
            if (socket.destroyed) {
              rejectHead(new Error("the fake forge closed the connection"));
              return;
            }
            pending.push({ resolve: resolveHead, reject: rejectHead });
          }),
      }),
    );
    socket.once("error", reject);
  });
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));
}

function idle(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("createFakeForgeServer", () => {
  let server: Server | undefined;
  let connection: Connection | undefined;

  afterEach(async () => {
    connection?.socket.destroy();
    await new Promise<void>((resolve) => (server === undefined ? resolve() : server.close(() => resolve())));
    server = undefined;
    connection = undefined;
  });

  it("answers a request sent on a keep-alive connection that idled longer than Node's default keep-alive timeout", async () => {
    server = createFakeForgeServer((_request, response) => response.end("{}"));
    connection = await openConnection(await listen(server));

    const first = connection.readResponse();
    connection.socket.write(REQUEST);
    expect((await first).split("\r\n")[0]).toBe("HTTP/1.1 200 OK");

    await idle(NODE_DEFAULT_KEEP_ALIVE_MS + 1_000);

    const second = connection.readResponse();
    connection.socket.write(REQUEST);
    expect((await second).split("\r\n")[0]).toBe("HTTP/1.1 200 OK");
  });

  it("announces no idle timeout to its clients", async () => {
    server = createFakeForgeServer((_request, response) => response.end("{}"));
    connection = await openConnection(await listen(server));

    const head = connection.readResponse();
    connection.socket.write(REQUEST);
    const lines = (await head).split("\r\n");

    expect(lines).toContain("Connection: keep-alive");
    expect(lines.some((line) => line.startsWith("Keep-Alive:"))).toBe(false);
  });
});
