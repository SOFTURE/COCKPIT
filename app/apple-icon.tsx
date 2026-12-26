// The iOS home screen icon: full bleed, iOS rounds it itself. iOS takes one image for light and dark mode and darkens a
// coloured ground itself, which leaves a white glyph on black. The dark pair, an orange gauge, keeps its colour in both.
import { APPLE_ICON_SIZE, drawAppIcon } from "@softure-ai/theme-kit/next";
import { Gauge } from "lucide";
import { APP_ICON_THEME } from "../src/brand/app-icon-theme.ts";

export const size = APPLE_ICON_SIZE;
export const contentType = "image/png";

export default function AppleIcon(): Response {
  return drawAppIcon({ theme: APP_ICON_THEME, icon: Gauge, size: APPLE_ICON_SIZE, scheme: "dark", shape: "square" });
}
