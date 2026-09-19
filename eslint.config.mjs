// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * FoumN is Arabic-first / RTL-first. CSS logical properties (`ms-*`, `me-*`,
 * `ps-*`, `pe-*`, `start-*`, `end-*`) must be used instead of physical
 * direction utilities (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`,
 * `text-left`, `text-right`, `border-l-*`, `border-r-*`, `rounded-l-*`,
 * `rounded-r-*`) so the UI mirrors correctly for `dir="rtl"`.
 *
 * This rule inspects JSX attribute string literals (className/class) and
 * flags any Tailwind utility token that hardcodes a physical direction.
 * It is a no-op on files with no JSX (the selector simply matches nothing).
 */
const PHYSICAL_DIRECTION_PATTERN =
  /(^|[\s"'`])(ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r|text-left|text-right)-[a-z0-9.\[\]/:-]*\b/;

const noPhysicalDirectionMessage =
  "لا تستخدم فئات Tailwind الفيزيائية للاتجاه (ml-/mr-/pl-/pr-/left-/right-/text-left/text-right/border-l-/border-r-/rounded-l-/rounded-r-). " +
  "استخدم الخصائص المنطقية بدلاً من ذلك (ms-/me-/ps-/pe-/start-/end-) لدعم اللغة العربية RTL. " +
  "Do not use physical Tailwind direction classes — use logical properties (ms-/me-/ps-/pe-/start-/end-) so the UI mirrors correctly for RTL.";

export default tseslint.config(
  {
    ignores: [
      "**/.next/**",
      "**/.turbo/**",
      "**/dist/**",
      "**/node_modules/**",
      "**/coverage/**",
      "**/playwright-report/**",
      // مخرجات Serwist المولَّدة وقت البناء — ملف مصغَّر لا نكتبه ولا نراجعه
      "**/public/sw.js",
      "**/public/swe-worker-*.js",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // سكربتات Node (.mjs وكل ما تحت scripts/) تعمل في بيئة Node لا المتصفح،
    // فـ console و process و __dirname معرّفة فيها. بدون هذا يرفع no-undef
    // 33 خطأً كاذباً على سكربتات صحيحة تماماً.
    files: ["**/*.mjs", "**/*.cjs", "**/scripts/**/*.{js,ts}"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        Buffer: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        fetch: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
      },
    },
  },
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          // Matches only within JSX attribute string literals, so this is a
          // no-op on files that contain no JSX at all.
          selector: `JSXAttribute[name.name=/^(className|class)$/] Literal[value=${JSON.stringify(
            PHYSICAL_DIRECTION_PATTERN.source,
          )}]`,
          message: noPhysicalDirectionMessage,
        },
        {
          selector: `JSXAttribute[name.name=/^(className|class)$/] TemplateElement[value.raw=${JSON.stringify(
            PHYSICAL_DIRECTION_PATTERN.source,
          )}]`,
          message: noPhysicalDirectionMessage,
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "style",
          property: "left",
          message: noPhysicalDirectionMessage,
        },
        {
          object: "style",
          property: "right",
          message: noPhysicalDirectionMessage,
        },
        {
          object: "style",
          property: "marginLeft",
          message: noPhysicalDirectionMessage,
        },
        {
          object: "style",
          property: "marginRight",
          message: noPhysicalDirectionMessage,
        },
        {
          object: "style",
          property: "paddingLeft",
          message: noPhysicalDirectionMessage,
        },
        {
          object: "style",
          property: "paddingRight",
          message: noPhysicalDirectionMessage,
        },
      ],
    },
  },
  {
    files: ["**/*.config.{js,mjs,cjs,ts}", "**/*.d.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
);
