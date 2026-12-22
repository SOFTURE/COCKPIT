import { ADMIN_ROLE, users } from "@softure-ai/auth";
import { createSession, findSessionUser, grantRole } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { claimDueScheduledTasks, findScheduledTask, insertScheduledTask } from "../../modules/projects/scheduled-tasks.ts";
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

  it("pauses the removed teammate's planned scheduled tasks and leaves the others' as they are", async () => {
    const teammate = await createTestAccount(context.db, { email: TEAMMATE, password: PASSWORD, createdAt: context.clock.now() });
    const theirs = "6c3f1d2a-8b4e-4c1a-9e7f-0a1b2c3d4e01";
    const owners = "6c3f1d2a-8b4e-4c1a-9e7f-0a1b2c3d4e02";
    for (const [id, createdBy] of [[theirs, teammate.id], [owners, ownerId]] as const) {
      const at = context.clock.now();
      const stored = await insertScheduledTask(context.db, { id, title: "Check code quality", prompt: "Run the review.", repositoryKeys: ["example-org/alpha-app"], runAt: at, repeat: "daily", createdBy, createdByName: null, at });
      expect(stored.ok).toBe(true);
    }

    expect(await removeMember(context, { actorId: ownerId, memberId: teammate.id })).toEqual({ ok: true, value: undefined });

    const claimed = await claimDueScheduledTasks(context.db, { at: context.clock.now(), staleBefore: new Date(0), limit: 10, getNextRunAt: () => null });
    expect(claimed.ok && claimed.value.map((task) => task.id)).toEqual([owners]);
    const kept = await findScheduledTask(context.db, theirs);
    expect(kept.ok && kept.value).toMatchObject({ status: "scheduled", paused: true });
  });

  it("removes nothing when a step of the removal fails", async () => {
    const teammate = await createTestAccount(context.db, { email: TEAMMATE, password: PASSWORD, createdAt: context.clock.now() });
    const session = await createSession(context, teammate.id);
    await context.db.execute(sql`create table removal_blocker (user_id uuid references ${users} (id) on delete restrict)`);
    await context.db.execute(sql`insert into removal_blocker values (${teammate.id})`);

    expect(await removeMember(context, { actorId: ownerId, memberId: teammate.id })).toEqual({ ok: false, error: "team.storage_failed" });

    expect(await findSessionUser(context, session.token)).not.toBeNull();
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
