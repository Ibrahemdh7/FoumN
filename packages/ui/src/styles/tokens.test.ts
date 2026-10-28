import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The radius scale lives in three places — DESIGN.md (`rounded:` front
 * matter), design/tokens/foumn-tokens.json (`radii`) and tokens.css — and
 * the CSS copy went unwired for months because nothing compared them
 * (LESSONS.md rule 21). This suite is that comparison.
 */
const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");

/** Comments stripped, so a commented-out declaration or `@source` cannot satisfy a check. */
const css = read("./tokens.css").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = JSON.parse(read("../../../../design/tokens/foumn-tokens.json")) as {
  radii: Record<string, number | string>;
};
const designMd = read("../../../../DESIGN.md");

const SCALE = ["sm", "md", "lg", "full"] as const;
/** `rounded-full` is a static `calc(infinity * 1px)` utility in Tailwind 4, so only these are themed. */
const TAILWIND_THEMED = ["sm", "md", "lg"] as const;

const expectedPx = (step: string) => `${tokens.radii[step]}px`;

/** Top-level `rounded:` map from DESIGN.md's YAML front matter. */
function designMdRounded(): Record<string, string> {
  const block = /^rounded:\n((?:[ \t]+.*\n)+)/m.exec(designMd)?.[1] ?? "";
  return Object.fromEntries(
    [...block.matchAll(/^[ \t]+([\w-]+):[ \t]*(\S+)[ \t]*$/gm)].map((m) => [m[1], m[2]]),
  );
}

/** Bodies of every plain `:root { … }` block (not the dark-mode overrides). */
const rootBlocks = [...css.matchAll(/^:root\s*\{([^}]*)\}/gm)].map((m) => m[1]).join("\n");
/** Bodies of every `@theme inline { … }` block. */
const themeBlocks = [...css.matchAll(/@theme inline\s*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");

describe("radius tokens", () => {
  it("DESIGN.md and foumn-tokens.json define the same radius scale", () => {
    const fromDesignMd = designMdRounded();
    for (const step of SCALE) {
      expect(fromDesignMd[step], `DESIGN.md rounded.${step}`).toBe(expectedPx(step));
    }
  });

  it.each(SCALE)("tokens.css declares --fn-radius-%s on :root with the token value", (step) => {
    const declared = new RegExp(`--fn-radius-${step}:\\s*([^;]+);`).exec(rootBlocks)?.[1];
    expect(declared?.trim()).toBe(expectedPx(step));
  });

  it.each(TAILWIND_THEMED)(
    "@theme inline maps Tailwind's --radius-%s onto the FoumN token",
    (step) => {
      const mapped = new RegExp(`--radius-${step}:\\s*([^;]+);`).exec(themeBlocks)?.[1];
      expect(mapped?.trim()).toBe(`var(--fn-radius-${step})`);
    },
  );
});

describe("Tailwind source detection", () => {
  /**
   * Apps only auto-scan their own directory, and @foumn/ui reaches them
   * through a node_modules symlink that Tailwind skips — so a class used
   * only inside a shared component (Card's `rounded-lg`, TaskCard's
   * `w-fit`) was never generated. tokens.css is the one file every app
   * imports, so it registers the components itself.
   */
  it("tokens.css registers the @foumn/ui components as a Tailwind source", () => {
    const sources = [...css.matchAll(/@source\s+"([^"]+)"/g)].map((m) => m[1] ?? "");
    const coversComponents = sources.some((source) => {
      const dir = new URL(source.endsWith("/") ? source : `${source}/`, import.meta.url);
      return (
        existsSync(new URL("Card.tsx", dir)) || existsSync(new URL("components/Card.tsx", dir))
      );
    });
    expect(sources, "@source paths in tokens.css").not.toHaveLength(0);
    expect(coversComponents).toBe(true);
  });
});
