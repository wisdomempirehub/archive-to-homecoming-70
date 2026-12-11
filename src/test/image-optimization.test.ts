import { afterEach, describe, expect, it, vi } from "vitest";
import { optimizePhotograph } from "@/lib/image-optimization";

afterEach(() => vi.restoreAllMocks());

describe("photograph upload optimization", () => {
  it("keeps vector artwork unchanged", async () => {
    const file = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    expect(await optimizePhotograph(file)).toBe(file);
  });

  it("resizes a large photograph to 1920px and returns the smaller WebP", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 4000, height: 3000, close }),
    );
    const drawImage = vi.fn();
    const output = new Blob(["compressed"], { type: "image/webp" });
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (callback: BlobCallback) => callback(output),
    };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    const file = new File(["x".repeat(1000)], "photo.jpg", { type: "image/jpeg" });
    expect(await optimizePhotograph(file)).toBe(output);
    expect(canvas.width).toBe(1920);
    expect(canvas.height).toBe(1440);
    expect(close).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it("keeps the original if conversion would increase the transfer size", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 640, height: 480, close }),
    );
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback: BlobCallback) =>
        callback(new Blob(["larger output"], { type: "image/webp" })),
    };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    const file = new File(["tiny"], "photo.jpg", { type: "image/jpeg" });
    expect(await optimizePhotograph(file)).toBe(file);
    expect(close).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
