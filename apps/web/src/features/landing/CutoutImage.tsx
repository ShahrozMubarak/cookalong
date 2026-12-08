"use client";

import type { CSSProperties } from "react";
import type { LandingImageAsset, LandingImageId } from "./assets";
import { getLandingImage } from "./assets";

export interface CutoutImageProps {
  id: LandingImageId;
  alt?: string;
  className?: string;
  imgClassName?: string;
  shadow?: boolean;
  priority?: boolean;
  style?: CSSProperties;
  assetOverride?: LandingImageAsset;
}

/**
 * Renders an alpha-cutout food asset merged directly onto the page canvas
 * with explicit aspect ratio (zero CLS) and a subtle contact shadow underneath.
 */
export function CutoutImage({
  id,
  alt,
  className = "",
  imgClassName = "",
  shadow = true,
  priority = false,
  style,
  assetOverride,
}: CutoutImageProps) {
  const asset = assetOverride ?? getLandingImage(id);

  return (
    <div
      data-cutout-id={asset.id}
      data-placeholder={asset.isPlaceholder ? "true" : "false"}
      style={{
        aspectRatio: `${asset.width} / ${asset.height}`,
        ...style,
      }}
      className={`relative select-none ${className}`}
    >
      {shadow ? (
        <div
          aria-hidden="true"
          className="landing-cutout-shadow pointer-events-none absolute inset-x-[14%] bottom-[2%] h-[16%] rounded-full blur-[6px]"
        />
      ) : null}

      <picture className="relative block h-full w-full">
        {asset.avifSrc ? <source srcSet={asset.avifSrc} type="image/avif" /> : null}
        {asset.webpSrc ? <source srcSet={asset.webpSrc} type="image/webp" /> : null}
        <img
          src={asset.src}
          width={asset.width}
          height={asset.height}
          alt={alt ?? asset.label}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={`landing-cutout-img relative block h-full w-full bg-transparent object-contain ${imgClassName}`}
        />
      </picture>
    </div>
  );
}
