import { describe, it, expect } from "vitest";
import {
  mediaCanPublish,
  mediaDetailsSchema,
  imageDimensions,
  GALLERY_LINK_SECONDS,
} from "@/lib/gallery-rules";

describe("Gallery consent and delivery", () => {
  const approved = {
    consent_confirmed: true,
    safeguarding_confirmed: true,
    alt_text: "Community activity",
  };
  it("blocks media without consent", () =>
    expect(mediaCanPublish({ ...approved, consent_confirmed: false })).toBe(false));
  it("requires safeguarding review for children and vulnerable beneficiaries", () =>
    expect(mediaCanPublish({ ...approved, safeguarding_confirmed: false })).toBe(false));
  it("allows consented, reviewed media with an accessible description", () =>
    expect(mediaCanPublish(approved)).toBe(true));
  it("rejects publication if consent is withdrawn", () =>
    expect(
      mediaDetailsSchema.safeParse({
        ...approved,
        consent_confirmed: false,
        caption: "",
        category: "Community",
        sort_order: 0,
        published: true,
      }).success,
    ).toBe(false));
  it("caps links at five minutes", () => expect(GALLERY_LINK_SECONDS).toBe(300));
  it("resizes large photographs to 1920 pixels without stretching", () =>
    expect(imageDimensions(4000, 2000, 1920)).toEqual({ width: 1920, height: 960 }));
  it("does not upscale small photographs", () =>
    expect(imageDimensions(320, 240, 640)).toEqual({ width: 320, height: 240 }));
});
