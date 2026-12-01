# Lessons

Numbered rules from real incidents in this repo (`## L-NNN: <rule>` with **Why**, **How to apply**
and **Applies to**). Written by softure-lesson; read by research, frame, plan, implement and the reviews.

## L-001: A slow read never goes through a server action or a promise streamed into the page

**Why:** On 2026-12-01 the Actions page read every watched project's workflows from the forge through a server
action called on mount; the App Router runs server actions one at a time together with navigations, so every link of
the app waited for the forge. Streaming the same read as a promise prop was no better: the router holds every
navigation until the page's stream ends (measured: the next screen's answer arrived in 0.06 s, the click committed
after 9 s).

**How to apply:** Data that can take long (forge reads, anything not answered by the database) is read by the client
part that shows it, from its own route handler under `app/api/`, with `useClientRead` (`src/shell/use-client-read.ts`)
and a schema; the part shows its own loader (`PendingField`) and the rest of the screen renders at once. Server
actions are for writes the person starts; `tests/shell/no-read-actions.test.ts` refuses an action file that exports a
read. Every screen that never answers 404 keeps the shared loading boundary (`src/shell/app-loading.tsx`).

**Applies to:** every screen under `app/(app)/`, every `actions.ts`.
