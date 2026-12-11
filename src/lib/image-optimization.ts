import { imageDimensions } from "./gallery-rules";

// Logos, animation and vector files keep their original format.
export async function optimizePhotograph(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const size = imageDimensions(bitmap.width, bitmap.height, 1920);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare photograph. Please try again.");
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const optimized = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Could not optimize photograph."))),
        "image/webp",
        0.8,
      );
    });
    return optimized.size < file.size ? optimized : file;
  } finally {
    bitmap.close();
  }
}
