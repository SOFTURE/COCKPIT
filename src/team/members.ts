// The team (FR-16): every account sees and answers the same projects; an admin (the owner) invites people and removes
// them. Removing deletes the account with its sessions, so the person's next request finds no session.
import { ADMIN_ROLE, userRoles, users } from "@softure-ai/auth";
import { deleteAuthUserData, findUserRoles, type AuthContext } from "@softure-ai/auth/server";
import { err, errorLogLabel, ok, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { pauseMemberScheduledTasks } from "../../modules/projects/scheduled-tasks.ts";
import { getAnswererName } from "./answerer-name.ts";

const logger = createLogger("team");

export interface Member {
  readonly id: string;
  readonly email: string;
  readonly displayName: string | null;
  readonly joinedAt: Date;
  readonly isAdmin: boolean;
}

export type RemoveMemberErrorCode = "team.cannot_remove_yourself" | "team.member_not_found" | "team.storage_failed";

export interface RemoveMemberInput {
  /** The signed-in admin; the caller checked the role. */
  readonly actorId: string;
  readonly memberId: string;
}

/** Every account, oldest first, with whether it holds `admin`. */
export async function listMembers(db: Queryable): Promise<Result<Member[], "team.storage_failed">> {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        joinedAt: users.createdAt,
        isAdmin: sql<boolean>`${userRoles.role} is not null`,
      })
      .from(users)
      .leftJoin(userRoles, and(eq(userRoles.userId, users.id), eq(userRoles.role, ADMIN_ROLE)))
      .orderBy(asc(users.createdAt), asc(users.email));
    return ok(rows.map((row) => ({ ...row, isAdmin: Boolean(row.isAdmin) })));
  } catch (error) {
    logger.error("listing members failed", { error: errorLogLabel(error) });
    return err("team.storage_failed");
  }
}

/**
 * Removes another account in one transaction, or nothing of it. Their planned scheduled tasks are paused, so nothing is
 * sent in the name of someone who left until an admin resumes a task or deletes it. The admin cannot remove themselves, so the
 * team never loses its last way in by mistake.
 */
export async function removeMember(context: AuthContext, input: RemoveMemberInput): Promise<Result<undefined, RemoveMemberErrorCode>> {
  if (input.memberId === input.actorId) {
    return err("team.cannot_remove_yourself");
  }
  const members = await listMembers(context.db);
  if (!members.ok) {
    return members;
  }
  if (!members.value.some((member) => member.id === input.memberId)) {
    return err("team.member_not_found");
  }
  try {
    await context.db.transaction(async (tx) => {
      await pauseMemberScheduledTasks(tx, input.memberId, context.clock.now());
      await deleteAuthUserData({ ...context, db: tx }, input.memberId);
    });
    logger.info("member removed", { user_id: input.actorId, member_id: input.memberId });
    return ok();
  } catch (error) {
    logger.error("removing a member failed", { user_id: input.actorId, member_id: input.memberId, error: errorLogLabel(error) });
    return err("team.storage_failed");
  }
}

/** The account's name as people read it (FR-16), for a path that knows only the account, such as an assistant's token. */
export async function findAnswererName(db: Queryable, userId: string): Promise<Result<string, "team.member_not_found" | "team.storage_failed">> {
  try {
    const [row] = await db.select({ email: users.email, displayName: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
    return row === undefined ? err("team.member_not_found") : ok(getAnswererName(row));
  } catch (error) {
    logger.error("reading an account name failed", { user_id: userId, error: errorLogLabel(error) });
    return err("team.storage_failed");
  }
}

/**
 * Whether the account holds `admin`, stored or configured, for a path that knows only the account, such as an
 * assistant's token (the panel asks the session with `hasRole`).
 */
export async function findIsAdmin(context: AuthContext, userId: string): Promise<Result<boolean, "team.member_not_found" | "team.storage_failed">> {
  try {
    const [user] = await context.db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    if (user === undefined) {
      return err("team.member_not_found");
    }
    const roles = await findUserRoles(context, user);
    return ok(roles.has(ADMIN_ROLE));
  } catch (error) {
    logger.error("reading an account's roles failed", { user_id: userId, error: errorLogLabel(error) });
    return err("team.storage_failed");
  }
}
