import { describe, expect, it } from "vitest";
import { kampalaToIso, isoToKampala, registrationState } from "@/lib/events";

const base = {
  registration_enabled: true,
  status: "scheduled",
  registration_deadline: "2026-12-01T09:00:00.000Z",
  starts_at: "2026-12-05T07:00:00.000Z",
  capacity: 2,
};

describe("events", () => {
  it("treats entered times as Kampala time (UTC+3)", () => {
    expect(kampalaToIso("2026-12-05", "10:00")).toBe("2026-12-05T07:00:00.000Z");
    expect(isoToKampala("2026-12-05T22:30:00.000Z")).toEqual({ date: "2026-12-06", time: "01:30" });
  });
  it("closes registration after the deadline", () => {
    expect(registrationState(base, 0, new Date("2026-12-01T09:01:00Z"))).toBe("deadline_passed");
    expect(registrationState(base, 0, new Date("2026-11-30T00:00:00Z"))).toBe("open");
  });
  it("closes registration when capacity is reached", () => {
    expect(registrationState(base, 2, new Date("2026-11-30T00:00:00Z"))).toBe("full");
  });
});
