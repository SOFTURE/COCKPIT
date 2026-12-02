import { ADMIN_ROLE } from "@softure-ai/auth";
import { createSession, findSessionUser, grantRole } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findAnswererName, listMembers, removeMember } from "../../src/team/members.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";

const PASSWORD = "a long test password";
const TEAMMATE = "teammate@example.com";

describe("team", () => {
  let context: TestContext;
  let ownerId: string;

  beforeEach(async () => {
    context = await createTestContext();
    const owner = await createTestAccount(context.db, { email: "owner@example.com", password: PASSWORD, createdAt: new Date(context.clock.now().getTime() - 60_000) });
    ownerId = owner.id;
    const granted = await grantRole(context, { userId: owner.id, role: ADMIN_ROLE });
    expect(granted.ok).toBe(true);
  });

  afterEach(async () => {
    await context.database.close();
  });

  it("lists the owner first as admin, then a teammate the operator created, without admin", async () => {
    await createTestAccount(context.db, { email: TEAMMATE, password: PASSWORD, createdAt: context.clock.now() });

    const members = await listMembers(context.db);

    expect(members.ok && members.value.map((member) => [member.email, member.isAdmin])).toEqual([
      ["owner@example.com", true],
      [TEAMMATE, false],
    ]);
  });

  it("removes a teammate with their sessions, so their next request finds no session", async () => {
    const teammate = await createTestAccount(context.db, { email: TEAMMATE, password: PASSWORD, createdAt: context.clock.now() });
    const session = await createSession(context, teammate.id);
    expect(await findSessionUser(context, session.token)).not.toBeNull();

    const removed = await removeMember(context, { actorId: ownerId, memberId: teammate.id });

    expect(removed).toEqual({ ok: true, value: undefined });
    expect(await findSessionUser(context, session.token)).toBeNull();
    const members = await listMembers(context.db);
    expect(members.ok && members.value.map((member) => member.email)).toEqual(["owner@example.com"]);
  });

  it("refuses to remove the signed-in admin themselves", async () => {
    expect(await removeMember(context, { actorId: ownerId, memberId: ownerId })).toEqual({ ok: false, error: "team.cannot_remove_yourself" });
  });

  it("refuses to remove an account that does not exist", async () => {
    const removed = await removeMember(context, { actorId: ownerId, memberId: "00000000-0000-4000-8000-000000000000" });

    expect(removed).toEqual({ ok: false, error: "team.member_not_found" });
  });

  it("names an account by its email when it has no display name, and refuses an unknown account", async () => {
    expect(await findAnswererName(context.db, ownerId)).toEqual({ ok: true, value: "owner@example.com" });
    expect(await findAnswererName(context.db, "00000000-0000-4000-8000-000000000000")).toEqual({ ok: false, error: "team.member_not_found" });
  });
});
