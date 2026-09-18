import { describe, expect, it } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import ur from "../messages/ur.json";

type Catalog = Record<string, unknown>;

/**
 * Walks a message tree and returns every leaf's dotted key path
 * (`"worker.task.continue"`, not `"worker"` or `"worker.task"`). A leaf
 * is any non-object value — in practice always a string, but this
 * doesn't assume that so a bad edit (an accidental array/number) still
 * surfaces as a real path instead of being silently skipped.
 */
function collectPaths(node: unknown, prefix = ""): string[] {
  if (node === null || typeof node !== "object" || Array.isArray(node)) {
    return prefix ? [prefix] : [];
  }
  return Object.entries(node as Catalog).flatMap(([key, value]) =>
    collectPaths(value, prefix ? `${prefix}.${key}` : key),
  );
}

function readPath(catalog: Catalog, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc === null || typeof acc !== "object") return undefined;
    return (acc as Catalog)[key];
  }, catalog);
}

/**
 * The trilingual promise (CONTRACT.md / this package's task brief) only
 * covers the worker app's own surfaces plus the namespaces every locale
 * shares regardless of role (common strings and the task-status labels
 * every role's UI reads). Host and partner UI are Arabic-only in the
 * MVP, so their namespaces are allowed to lag in en/ur.
 */
const REQUIRED_TRILINGUAL_NAMESPACES = ["common", "status", "worker"] as const;

const CATALOGS = { ar, en, ur } as const;

describe("@foumn/i18n message catalogs", () => {
  it("are valid, non-empty objects", () => {
    for (const [name, catalog] of Object.entries(CATALOGS)) {
      expect(catalog, name).toBeTypeOf("object");
      expect(collectPaths(catalog).length, `${name} has no message keys`).toBeGreaterThan(0);
    }
  });

  it("have no empty-string message values", () => {
    for (const [name, catalog] of Object.entries(CATALOGS)) {
      for (const path of collectPaths(catalog)) {
        const value = readPath(catalog, path);
        expect(typeof value, `${name}.${path} is not a string leaf`).toBe("string");
        expect((value as string).length, `${name}.${path} is an empty string`).toBeGreaterThan(0);
      }
    }
  });

  type RequiredNamespace = (typeof REQUIRED_TRILINGUAL_NAMESPACES)[number];
  type NonDefaultLocale = "en" | "ur";

  describe.each(REQUIRED_TRILINGUAL_NAMESPACES)(
    'namespace "%s" is fully trilingual',
    (namespace: RequiredNamespace) => {
      const arPaths = collectPaths((ar as Catalog)[namespace], namespace);

      it("ar defines at least one key (sanity check the namespace exists)", () => {
        expect(arPaths.length).toBeGreaterThan(0);
      });

      it.each(["en", "ur"] as const)("%s has every key ar has", (locale: NonDefaultLocale) => {
        const localePaths = new Set(collectPaths((CATALOGS[locale] as Catalog)[namespace], namespace));
        const missing = arPaths.filter((path) => !localePaths.has(path));
        expect(missing, `${locale} is missing: ${missing.join(", ")}`).toEqual([]);
      });

      it.each(["en", "ur"] as const)("%s has no extra keys ar doesn't have", (locale: NonDefaultLocale) => {
        const arSet = new Set(arPaths);
        const localePaths = collectPaths((CATALOGS[locale] as Catalog)[namespace], namespace);
        const extra = localePaths.filter((path) => !arSet.has(path));
        expect(extra, `${locale} has keys ar doesn't: ${extra.join(", ")}`).toEqual([]);
      });
    },
  );

  it("keeps ar as the complete source of truth (every en/ur key exists in ar)", () => {
    const arSet = new Set(collectPaths(ar));
    for (const [name, catalog] of [
      ["en", en],
      ["ur", ur],
    ] as const) {
      const orphaned = collectPaths(catalog).filter((path) => !arSet.has(path));
      expect(orphaned, `${name} has keys not present in ar: ${orphaned.join(", ")}`).toEqual([]);
    }
  });
});
