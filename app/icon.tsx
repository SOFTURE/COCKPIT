// The tab and bookmark icon: a white gauge on COCKPIT's orange, drawn the way every SOFTURE app draws its icon.
import { APP_ICON_SIZE, drawAppIcon } from "@softure-ai/theme-kit/next";
import { Gauge } from "lucide";
import { APP_ICON_THEME } from "../src/brand/app-icon-theme.ts";

export const size = APP_ICON_SIZE;
export const contentType = "image/png";

export default function Icon(): Response {
  return drawAppIcon({ theme: APP_ICON_THEME, icon: Gauge });
}
