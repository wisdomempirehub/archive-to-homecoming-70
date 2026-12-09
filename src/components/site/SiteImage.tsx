import type { ImgHTMLAttributes } from 'react';
import hero from '@/assets/hero.jpg';
import community from '@/assets/community.jpg';
import youth from '@/assets/youth.jpg';
import heroSmall from '@/assets/hero-640.webp.asset.json';
import heroMedium from '@/assets/hero-1280.webp.asset.json';
import heroLarge from '@/assets/hero-1920.webp.asset.json';
import communitySmall from '@/assets/community-640.webp.asset.json';
import communityLarge from '@/assets/community-1280.webp.asset.json';
import youthSmall from '@/assets/youth-640.webp.asset.json';
import youthLarge from '@/assets/youth-1280.webp.asset.json';

const photographs: Record<string, { src: string; srcSet: string }> = {
  [hero]: { src: heroLarge.url, srcSet: `${heroSmall.url} 640w, ${heroMedium.url} 1280w, ${heroLarge.url} 1920w` },
  [community]: { src: communityLarge.url, srcSet: `${communitySmall.url} 640w, ${communityLarge.url} 1280w` },
  [youth]: { src: youthLarge.url, srcSet: `${youthSmall.url} 640w, ${youthLarge.url} 1280w` },
};

export function SiteImage({ src, srcSet, sizes = '100vw', loading = 'lazy', decoding = 'async', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const photograph = src ? photographs[src] : undefined;
  return <img {...props} src={photograph?.src ?? src} srcSet={srcSet ?? photograph?.srcSet} sizes={sizes} loading={loading} decoding={decoding} />;
}