# Research: orange-app-icon

## In the repository
- `app/icon.tsx` (32 px, tab) and `app/apple-icon.tsx` (180 px, home screen) call `drawAppIcon` from
  `@softure-ai/theme-kit/next`, which takes the theme's `primary` / `primary-foreground` in the `light` or `dark` scheme.
- There is no web app manifest, so no manifest or `maskable` icons, and no `theme-color`.
- `extendTheme` gives a theme with other colours without changing the screens. The package needs no change.

## Contrast (WCAG)
| Pair | Ratio |
| --- | --- |
| white on `#EA580C` | 3.56, too low |
| white on `#CB4C0A` (the same hue, darker) | 4.6 |
| `#FB923C` on `#191919` | 7.8 |

## iOS and web app icons
- Safari takes one still image when the page is added to the home screen. `media="(prefers-color-scheme: dark)"` on
  `apple-touch-icon` has no effect ([report](https://stackoverflow.com/questions/78780916)); only native apps ship a dark
  and a tinted variant.
- In dark mode iOS derives a dark icon from that image. A light ground of a web app is darkened and the glyph keeps its
  colour ([report](https://github.com/yetone/magpie/issues/9238)). For a white glyph on a flat colour the reports differ: some
  native apps get a coloured glyph ([review](https://www.macstories.net/stories/ios-and-ipados-18-the-macstories-review/3/)),
  while #403 reports white on black for icons drawn exactly this way.
- Transparent parts become black, so the image must be opaque.
- The tinted look recolours every icon with the person's own tint; a site cannot opt out.
- An icon already on the home screen is a copy: it changes only when the page is added again.
