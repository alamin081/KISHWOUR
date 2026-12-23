import Image from "next/image";
import Link from "next/link";

import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  /** Rendered height in pixels; width follows the logo's aspect ratio. */
  height?: number;
  priority?: boolean;
  /** Wrap the logo in a link to the home page. */
  asHomeLink?: boolean;
};

/** The original Kishwour logo. Do not recolour, crop or restyle it. */
export function BrandLogo({
  className,
  height = 48,
  priority = false,
  asHomeLink = false,
}: BrandLogoProps) {
  const { src, width: w, height: h, alt } = siteConfig.logo;
  const width = Math.round((w / h) * height);

  const image = (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      className={cn("h-auto select-none", className)}
      style={{ width, maxWidth: "100%" }}
    />
  );

  if (!asHomeLink) return image;

  return (
    <Link href="/" aria-label={`${siteConfig.name} home`} className="inline-flex">
      {image}
    </Link>
  );
}

type EnterpriseBrandLockupProps = {
  className?: string;
  /** Diameter of the original Kishwour oval emblem in pixels. */
  logoSize?: number;
  priority?: boolean;
  asHomeLink?: boolean;
  /** Compact mode for narrow mobile headers. */
  compact?: boolean;
};

/**
 * Header brand lockup pairing the exact original Kishwour Oval Logo (extracted from the
 * official company PDF) with the KISHWOUR ENTERPRISE wordmark and heritage tagline.
 * The oval emblem itself is never cropped, recoloured, or distorted.
 */
export function EnterpriseBrandLockup({
  className,
  logoSize = 52,
  priority = false,
  asHomeLink = true,
  compact = false,
}: EnterpriseBrandLockupProps) {
  const { src, alt } = siteConfig.ovalLogo;

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 sm:gap-3.5", className)}>
      <Image
        src={src}
        alt={alt}
        width={logoSize}
        height={logoSize}
        priority={priority}
        className="shrink-0 object-contain select-none"
        style={{ width: logoSize, height: logoSize }}
      />
      <span
        aria-hidden
        className={cn("w-px shrink-0 bg-forest/30", compact ? "h-8" : "h-9 sm:h-11")}
      />
      <span className="flex flex-col justify-center leading-none">
        <span
          className={cn(
            "font-serif font-semibold tracking-[0.04em] text-forest uppercase",
            compact
              ? "text-[0.82rem] leading-[1.08]"
              : "text-[0.88rem] leading-[1.06] sm:text-[1.02rem]",
          )}
        >
          KISHWOUR
          <br />
          ENTERPRISE
        </span>
        <span
          className={cn(
            "mt-0.5 font-serif text-forest/80 italic",
            compact ? "text-[0.65rem]" : "text-[0.68rem] sm:text-[0.74rem]",
          )}
        >
          Crafted with Heritage
        </span>
      </span>
    </span>
  );

  if (!asHomeLink) return content;

  return (
    <Link
      href="/"
      aria-label="Kishwour Enterprise — Crafted with Heritage, home"
      className="inline-flex items-center rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {content}
    </Link>
  );
}
