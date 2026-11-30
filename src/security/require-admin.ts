// The admin check of the actions that configure what COCKPIT watches and how it groups it (FR-16: teammates see and
// answer, the configuration stays the owner's).
import "server-only";
import { ADMIN_ROLE, type AuthUser } from "@softure-ai/auth";
import { authorizeRole } from "@softure-ai/auth/next";
import { redirect } from "next/navigation";

/** The signed-in admin; anyone else is sent to the landing page, as the Team actions do. */
export async function requireAdmin(): Promise<AuthUser> {
  const admin = await authorizeRole(ADMIN_ROLE);
  if (!admin.ok) {
    redirect("/");
  }
  return admin.value;
}
