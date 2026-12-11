import type { ImgHTMLAttributes } from "react";
import hero from "@/assets/hero.jpg";
import community from "@/assets/community.jpg";
import youth from "@/assets/youth.jpg";

const photographs: Record<string, string> = {
  [hero]: hero,
  [community]: community,
  [youth]: youth,
};

export function SiteImage({
  src,
  srcSet,
  sizes = "100vw",
  loading = "lazy",
  decoding = "async",
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const photograph = src ? photographs[src] : undefined;

  return (
    <img
      {...props}
      src={photograph ?? src}
      srcSet={srcSet}
      sizes={sizes}
      loading={loading}
      decoding={decoding}
    />
  );
}
