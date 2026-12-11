import { describe, expect, it } from "vitest";
import { approvedPartners, partnerSchema } from "@/lib/partnerships";

describe("partnership publication", () => {
  it("does not publish unapproved partnerships", () => {
    expect(
      approvedPartners([
        { title: "Unapproved", published: false, sort_order: 0 },
        { title: "Approved", published: true, sort_order: 2 },
      ]).map((row) => row.title),
    ).toEqual(["Approved"]);
  });
  it("defaults new partnerships to unpublished", () => {
    expect(
      partnerSchema.parse({ title: "Review required", category: "Collaboration", sort_order: 0 })
        .published,
    ).toBe(false);
  });
  it("respects administrator display order", () => {
    expect(
      approvedPartners([
        { title: "Second", published: true, sort_order: 20 },
        { title: "First", published: true, sort_order: 10 },
      ]).map((row) => row.title),
    ).toEqual(["First", "Second"]);
  });
  it("rejects executable website URLs", () => {
    expect(
      partnerSchema.safeParse({
        title: "Partner",
        category: "Collaboration",
        sort_order: 0,
        website: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });
});
