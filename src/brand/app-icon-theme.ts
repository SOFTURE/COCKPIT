// The app icon's own colours: orange, so COCKPIT is told apart from other apps on the same theme. The screens keep the
// theme's colours. Each pair has a contrast of at least 4.5:1.
import { extendTheme } from "@softure-ai/theme-kit";
import { theme } from "@softure-ai/theme-notion";

/** `light`: a white glyph on the brand orange #EA580C, darkened for the contrast. `dark`: a lighter orange on a dark ground. */
export const APP_ICON_THEME = extendTheme(theme, {
  name: "cockpit-icon",
  colors: {
    primary: { light: "#cb4c0a", dark: "#191919" },
    "primary-foreground": { light: "#ffffff", dark: "#fb923c" },
  },
});
