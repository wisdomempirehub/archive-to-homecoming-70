import { supabase } from "@/integrations/supabase/client";
import { imageDimensions } from "./gallery-rules";
import { z } from "zod";

const photos = ["image/jpeg", "image/png", "image/webp"];
const videos = ["video/mp4", "video/webm"];
export const GALLERY_ACCEPT = [...photos, ...videos].join(",");

async function webp(source: CanvasImageSource, width: number, height: number, max: number) {
  const dimensions = imageDimensions(width, height, max);
  const canvas = document.createElement("canvas");
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare image");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not optimize image"))),
      "image/webp",
      0.82,
    ),
  );
}

async function videoThumbnail(file: File) {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Could not read this video")), 15000);
      video.onloadeddata = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("Please upload a playable MP4 or WebM video"));
      };
      video.src = url;
    });
    return await webp(video, video.videoWidth, video.videoHeight, 640);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function uploadGalleryFile(file: File, albumId: string) {
  z.uuid().parse(albumId);
  if (![...photos, ...videos].includes(file.type))
    throw new Error("Choose JPG, PNG, WebP, MP4 or WebM");
  const isPhoto = photos.includes(file.type);
  if (file.size === 0 || file.size > (isPhoto ? 20 : 50) * 1024 * 1024)
    throw new Error(isPhoto ? "Photographs must be under 20MB" : "Videos must be under 50MB");
  const id = crypto.randomUUID();
  const storage_path = `${albumId}/${id}.${isPhoto ? "webp" : file.type === "video/mp4" ? "mp4" : "webm"}`;
  const thumbnail_path = `${albumId}/${id}-thumb.webp`;
  let body: Blob = file;
  let thumbnail: Blob;
  if (isPhoto) {
    const bitmap = await createImageBitmap(file);
    try {
      body = await webp(bitmap, bitmap.width, bitmap.height, 1920);
      thumbnail = await webp(bitmap, bitmap.width, bitmap.height, 640);
    } finally {
      bitmap.close();
    }
  } else thumbnail = await videoThumbnail(file);
  const uploaded: string[] = [];
  try {
    for (const [path, blob] of [
      [storage_path, body],
      [thumbnail_path, thumbnail],
    ] as const) {
      const { error } = await supabase.storage.from("gallery").upload(path, blob, {
        contentType: path.endsWith(".webp") ? "image/webp" : file.type,
        cacheControl: "300",
      });
      if (error) throw error;
      uploaded.push(path);
    }
    return {
      storage_path,
      thumbnail_path,
      kind: isPhoto ? ("photo" as const) : ("video" as const),
    };
  } catch (error) {
    if (uploaded.length) await supabase.storage.from("gallery").remove(uploaded);
    throw error;
  }
}
