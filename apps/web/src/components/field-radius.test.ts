import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * DESIGN.md "Shapes": fields take `sm` (8px), buttons and interactive
 * elements `md` (12px). Once change 0005 wired `rounded-md` to 12px, every
 * text field still on `rounded-md` silently grew rounder than the button
 * beside it. These are the files that render a native field; the second
 * test fails when a field appears anywhere else, so the list can't go stale.
 */
const webRoot = fileURLToPath(new URL("../../", import.meta.url));

const FIELD_FILES = [
  "app/[locale]/login/page.tsx",
  "src/components/host/DisputeAction.tsx",
  "src/components/host/PropertySettingsForm.tsx",
  "src/components/ops/DisputeDecision.tsx",
];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/**
 * A visible native field. `type="file"` inputs are excluded: the worker flow
 * hides them (`className="hidden"`) and opens the camera from a Button.
 */
function hasVisibleField(source: string): boolean {
  if (/<(textarea|select)\b/.test(source)) return true;
  return [...source.matchAll(/<input\b/g)].some((m) => {
    const tag = source.slice(m.index, source.indexOf("/>", m.index));
    return !/type="file"/.test(tag);
  });
}

/** The class strings that style a field: bordered surface with the accent focus ring. */
function fieldClassStrings(source: string): string[] {
  return [...source.matchAll(/"([^"]*border-line bg-surface[^"]*focus-visible:ring-accent[^"]*)"/g)].map(
    (m) => m[1] ?? "",
  );
}

describe("form field radius", () => {
  it.each(FIELD_FILES)("%s styles its fields with rounded-sm", (file) => {
    const classes = fieldClassStrings(readFileSync(join(webRoot, file), "utf8"));
    expect(classes, "field class strings found").not.toHaveLength(0);
    for (const cls of classes) {
      expect(cls.split(/\s+/)).toContain("rounded-sm");
      expect(cls.split(/\s+/)).not.toContain("rounded-md");
    }
  });

  it("no native field lives outside the checked files", () => {
    const withFields = [...tsxFiles(join(webRoot, "app")), ...tsxFiles(join(webRoot, "src"))]
      .filter((path) => hasVisibleField(readFileSync(path, "utf8")))
      .map((path) => relative(webRoot, path).replace(/\\/g, "/"))
      .sort();
    expect(withFields).toEqual([...FIELD_FILES].sort());
  });
});
