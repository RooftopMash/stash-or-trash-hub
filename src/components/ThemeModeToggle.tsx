import { useEffect, useState } from "react";
import { Monitor, Moon, Sun, Check } from "lucide-react";
import { useTheme, type ThemePreference } from "@/lib/theme";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  hint: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Light Mode", hint: "Crisp daylight white", Icon: Sun },
  { value: "dark", label: "Dark Mode", hint: "Low-glare midnight", Icon: Moon },
  { value: "system", label: "Auto (Device)", hint: "Follow system setting", Icon: Monitor },
];

export function ThemeModeToggle({
  variant = "icon",
  className,
}: {
  variant?: "icon" | "segmented";
  className?: string;
}) {
  const { preference, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const effectivePreference = mounted ? preference : "system";
  const effectiveResolved = mounted ? resolvedTheme : "light";

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Color theme mode"
        className={cn(
          "grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/60 p-1",
          className,
        )}
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const active = effectivePreference === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                active
                  ? "bg-slate-950 text-[#f5d061] dark:bg-[#d6a928] dark:text-slate-950 shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{value === "system" ? "Auto" : value === "dark" ? "Dark" : "Light"}</span>
              <span className="sr-only">{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = effectiveResolved === "dark" ? Moon : Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Choose Light or Dark appearance"
          title="Appearance: Light / Dark / Auto"
          className={cn(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/80 text-foreground transition-colors hover:bg-secondary cursor-pointer",
            className,
          )}
        >
          <ActiveIcon className="h-4 w-4 text-[#d6a928]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 p-1.5">
        <DropdownMenuLabel className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
          Display Appearance
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {OPTIONS.map(({ value, label, hint, Icon }) => {
          const active = preference === value;
          return (
            <DropdownMenuItem
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                "min-h-[38px] cursor-pointer justify-between gap-2 rounded-lg px-2.5 py-1.5",
                active && "bg-secondary font-bold",
              )}
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[#d6a928]" />
                <div>
                  <p className="text-xs leading-tight text-foreground">{label}</p>
                  <p className="text-[10px] text-muted-foreground">{hint}</p>
                </div>
              </div>
              {active && <Check className="h-3.5 w-3.5 text-[#d6a928]" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
