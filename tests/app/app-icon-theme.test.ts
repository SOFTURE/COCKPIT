import { getThemeColor, type ColorScheme } from "@softure-ai/theme-kit";
import { theme } from "@softure-ai/theme-notion";
import { describe, expect, it } from "vitest";
import { APP_ICON_THEME } from "../../src/brand/app-icon-theme.ts";

function getLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(scheme: ColorScheme): number {
  const [darker = 0, lighter = 0] = [
    getLuminance(getThemeColor(APP_ICON_THEME, "primary", scheme)),
    getLuminance(getThemeColor(APP_ICON_THEME, "primary-foreground", scheme)),
  ].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("the app icon's colours", () => {
  it.each(["light", "dark"] as const)("keep a contrast of at least 4.5:1 between the glyph and its ground (%s)", (scheme) => {
    expect(getContrast(scheme)).toBeGreaterThanOrEqual(4.5);
  });

  it("leave the colours of the screens as the theme has them", () => {
    expect(theme.colors.primary).not.toEqual(APP_ICON_THEME.colors.primary);
    expect(APP_ICON_THEME.colors.background).toEqual(theme.colors.background);
  });
});
