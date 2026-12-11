import { getCspNonce } from "@softure-ai/security/csp";
import { ThemeScript } from "@softure-ai/ui";
import { TooltipProvider } from "@softure-ai/theme-notion";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { getMessages } from "../messages/index.ts";
import config from "../softure.config.ts";
import { ZodWithoutEval } from "./zod-without-eval.tsx";
import "./globals.css";

const messages = getMessages(config.locale);

export const metadata: Metadata = {
  title: messages.meta.title,
  description: messages.meta.description,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// The theme script is inline, so it carries the request's CSP nonce (#312); reading the headers renders every page per
// request, which a nonce needs anyway.
export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  const nonce = getCspNonce(await headers());
  return (
    <html lang={config.locale} suppressHydrationWarning>
      <head>
        <ThemeScript nonce={nonce} />
      </head>
      <body>
        <ZodWithoutEval />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
