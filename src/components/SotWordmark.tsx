import { cn } from "@/lib/utils";

/**
 * The SOT brand wordmark. The capitals S · O · T are always emphasised so the
 * eye reads the acronym "SOT" out of "Stash Or Trash" — building instant brand
 * recall. Never render these letters in lowercase.
 */
export function SotWordmark({
  className,
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass = size === "lg" ? "text-lg" : size === "sm" ? "text-sm" : "text-base";

  return (
    <span
      translate="no"
      aria-label="Stash Or Trash"
      data-sot-brand="wordmark"
      className={cn(
        "notranslate inline-flex items-baseline whitespace-nowrap font-display font-extrabold tracking-tight text-foreground dark:text-white",
        sizeClass,
        className,
      )}
    >
      <span
        translate="no"
        className="notranslate text-stash dark:text-[#fde047] dark:drop-shadow-[0_0_8px_rgba(253,224,71,0.55)]"
      >
        S
      </span>
      <span translate="no" className="notranslate dark:text-slate-100">
        tash&nbsp;
      </span>
      <span
        translate="no"
        className="notranslate text-foreground dark:text-white dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.45)]"
      >
        O
      </span>
      <span translate="no" className="notranslate dark:text-slate-100">
        r&nbsp;
      </span>
      <span
        translate="no"
        className="notranslate text-trash dark:text-[#fb7185] dark:drop-shadow-[0_0_8px_rgba(251,113,133,0.55)]"
      >
        T
      </span>
      <span translate="no" className="notranslate dark:text-slate-100">
        rash
      </span>
    </span>
  );
}
