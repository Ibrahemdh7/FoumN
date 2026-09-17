/**
 * @foumn/config — shared Tailwind v4 preset (FoumN design tokens).
 *
 * Tailwind v4 is CSS-first (tokens normally live in `@theme` inside CSS via
 * `@import "tailwindcss"`), but apps still benefit from a single typed source
 * of truth for the brand tokens so both CSS (`@theme` blocks) and JS/TS
 * consumers (charts, inline styles, tests) read the exact same values.
 *
 * Usage in an app's global CSS:
 *   @import "tailwindcss";
 *   @theme {
 *     --color-fn-accent: #0B7A85;
 *     ...  (generate from `foumnTailwindPreset.theme.extend.colors`)
 *   }
 *
 * TODO(M2): add a build-time script that emits the `@theme` CSS block from
 * this object automatically instead of hand-copying values.
 */

export const foumnColors = {
  accent: {
    DEFAULT: "#0B7A85",
    ink: "#FFFFFF",
    soft: "#D7EEF0",
    text: "#0A6570",
  },
  kit: {
    DEFAULT: "#B7811C",
    soft: "#F6EBD2",
    text: "#8A5F0E",
  },
  ink: "#13252A",
  muted: "#566B70",
  bg: "#F5F8F8",
  surface: "#FFFFFF",
  surface2: "#EAF1F1",
  line: "#D3DDDE",
  lineStrong: "#B9C7C9",
  status: {
    scheduled: "#566B70",
    active: "#0B7A85",
    done: "#2B8A57",
    needsAttention: "#B9831B",
    failed: "#B9463A",
  },
} as const;

export const foumnColorsDark = {
  bg: "#0E181B",
  surface: "#142226",
  ink: "#E7EEEF",
  accent: "#45C2CB",
} as const;

/**
 * Font stacks. Fonts themselves are loaded by each app (e.g. via
 * `next/font`); this just names the CSS variables/family tokens so Tailwind
 * classes (`font-sans`, `font-display`, `font-mono`, `font-naskh`) stay
 * consistent across apps.
 */
export const foumnFonts = {
  sans: ["var(--font-ibm-plex-sans-arabic)", "system-ui", "sans-serif"],
  display: ["var(--font-readex-pro)", "var(--font-ibm-plex-sans-arabic)", "sans-serif"],
  naskh: ["var(--font-noto-naskh-arabic)", "serif"],
  mono: ["var(--font-ibm-plex-mono)", "monospace"],
} as const;

/**
 * Minimal touch target for the worker app, per DESIGN.md (>= 48px).
 */
export const foumnTouchTarget = "48px";

export interface FoumnTailwindPreset {
  darkMode: string;
  theme: {
    extend: {
      colors: typeof foumnColors;
      fontFamily: typeof foumnFonts;
      spacing: Record<string, string>;
    };
  };
}

/**
 * Tailwind v4 still accepts a JS preset object (via `@config` in CSS, or a
 * `tailwind.config.ts` for tooling that needs one, e.g. some editor
 * integrations). Keep this small — it exists so `@foumn/ui` and apps agree
 * on one token object instead of duplicating hex values.
 */
export const foumnTailwindPreset: FoumnTailwindPreset = {
  darkMode: "class",
  theme: {
    extend: {
      colors: foumnColors,
      fontFamily: foumnFonts,
      spacing: {
        "touch": foumnTouchTarget,
      },
    },
  },
};

export default foumnTailwindPreset;
