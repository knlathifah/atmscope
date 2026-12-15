import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { id } from "@/i18n/id";
import { fmt } from "@/i18n";

type Tree = { [k: string]: string | Tree };
const flatten = (t: Tree, prefix = ""): [string, string][] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[prefix + k, v]] : flatten(v, `${prefix}${k}.`)));
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  const enFlat = new Map(flatten(en));
  const idFlat = new Map(flatten(id as Tree));

  it("have the same keys", () => expect([...idFlat.keys()].sort()).toEqual([...enFlat.keys()].sort()));
  it("have no empty strings", () => [...enFlat, ...idFlat].forEach(([, v]) => expect(v.trim()).not.toBe("")));
  it("use the same placeholders per key", () => {
    for (const [k, v] of enFlat) expect(placeholders(idFlat.get(k)!), k).toEqual(placeholders(v));
  });
});

describe("fmt", () => {
  it("fills known params and leaves unknown ones visible", () => {
    expect(fmt("{n} of {total}", { n: 3 })).toBe("3 of {total}");
  });
});
