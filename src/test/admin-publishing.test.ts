import { describe, it, expect } from "vitest";
import { documentSchema, navigationSchema } from "../lib/cms";
import { canManage } from "../lib/admin-permissions";
describe("administrative publishing validation", () => {
  it("supports adding hiding and ordering structured sections", () => {
    const doc = documentSchema.parse({
      sections: [
        { id: "second", type: "text", hidden: true },
        { id: "first", type: "hero" },
      ],
    });
    expect(doc.sections.map((s) => s.id)).toEqual(["second", "first"]);
    expect(doc.sections[0]?.hidden).toBe(true);
  });
  it("rejects javascript section buttons", () =>
    expect(
      documentSchema.safeParse({
        sections: [{ id: "hero", type: "hero", href: "javascript:alert(1)" }],
      }).success,
    ).toBe(false));
  it("rejects unsafe menu links", () =>
    expect(
      navigationSchema.safeParse([{ id: "x", label: "Unsafe", href: "data:text/html,attack" }])
        .success,
    ).toBe(false));
  it("finance officers manage authorized financial records", () =>
    expect(canManage(["finance_officer"], "finances")).toBe(true));
});
