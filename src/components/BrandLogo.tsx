import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared brand logo renderer. Logos are fitted (never cropped) on a neutral pad
 * so wide wordmarks and pale marks both stay readable, with automatic monogram fallback
 * if an external CDN image fails or is rate-limited.
 */
export function BrandLogo({
  name,
  url,
  className,
  imgClassName,
}: {
  name: string;
  url?: string | null;
  className?: string;
  imgClassName?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [url]);

  const showImg = Boolean(url && !imgFailed);

  return (
    <div
      translate="no"
      data-sot-brand="brand-logo"
      className={cn(
        "notranslate flex shrink-0 items-center justify-center overflow-hidden rounded-lg p-1 font-bold transition-shadow",
        showImg
          ? "bg-white/95 ring-1 ring-slate-200 dark:bg-white dark:ring-white/40 dark:shadow-[0_0_20px_rgba(248,250,252,0.22),0_0_8px_rgba(245,208,97,0.22)]"
          : "bg-secondary text-foreground dark:bg-slate-800/95 dark:text-[#fde047] dark:ring-1 dark:ring-[#f5d061]/45 dark:shadow-[0_0_16px_rgba(245,208,97,0.28)]",
        className,
      )}
    >
      {showImg ? (
        <img
          src={url!}
          alt={name}
          translate="no"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={cn("notranslate h-full w-full object-contain", imgClassName)}
        />
      ) : (
        <span translate="no" className="notranslate" aria-hidden>
          {name.charAt(0).toUpperCase() || "B"}
        </span>
      )}
    </div>
  );
}
