import { describe, expect, it } from "vitest";
import { canManage, safeNavigationUrl } from "../lib/admin-permissions";
describe("administrative least privilege", () => {
  it("Super Admin has full control", () => expect(canManage(["admin"], "staff")).toBe(true));
  it("content managers cannot manage donations", () =>
    expect(canManage(["content_manager"], "donations")).toBe(false));
  it("programme managers manage projects", () =>
    expect(canManage(["programme_manager"], "projects")).toBe(true));
  it("finance officers cannot access cases", () =>
    expect(canManage(["finance_officer"], "assistance")).toBe(false));
  it("volunteer coordinators only manage volunteers", () => {
    expect(canManage(["volunteer_coordinator"], "volunteers")).toBe(true);
    expect(canManage(["volunteer_coordinator"], "staff")).toBe(false);
  });
  it("case officers manage assistance", () =>
    expect(canManage(["case_officer"], "assistance")).toBe(true));
  it("approved roles can be combined", () =>
    expect(canManage(["case_officer", "finance_officer"], "donations")).toBe(true));
  it("ordinary users and legacy editors gain no access", () => {
    expect(canManage([], "projects")).toBe(false);
    expect(canManage(["editor"], "donations")).toBe(false);
  });
  it("rejects unsafe external schemes", () => {
    expect(safeNavigationUrl("javascript:alert(1)")).toBe(false);
    expect(safeNavigationUrl("//evil.example")).toBe(false);
    expect(safeNavigationUrl("https://example.org/path")).toBe(true);
  });
});
