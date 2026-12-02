import { cn } from "@/lib/utils";

interface SchoolLogoProps {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
}

export function SchoolLogo({ className, compact = false, inverted = false }: SchoolLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="var(--primary)" />
        <path
          d="M11 19.5c0-5 4-9 9-9s9 4 9 9c0 3.7-2.2 6.8-5.4 8.2L20 31l-3.6-3.3C13.2 26.3 11 23.2 11 19.5Z"
          fill="var(--primary-foreground)"
          fillOpacity="0.96"
        />
        <circle cx="27.5" cy="12.5" r="6" fill="var(--emerald-brand)" />
        <path
          d="M24.8 12.6l1.8 1.8 3.6-3.7"
          stroke="var(--primary-foreground)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="20" cy="19.5" r="3.4" fill="var(--primary)" />
      </svg>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display text-lg font-bold tracking-tight",
              inverted ? "text-hero-foreground" : "text-foreground",
            )}
          >
            Encontrei na Escola
          </span>
          <span
            className={cn(
              "text-[11px] font-medium tracking-wide",
              inverted ? "text-hero-foreground/75" : "text-muted-foreground",
            )}
          >
            Achados e Perdidos Escolar
          </span>
        </span>
      )}
    </span>
  );
}