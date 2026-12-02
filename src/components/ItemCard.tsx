import { Calendar, MapPin, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  formatBrDate,
  getStatusBadgeClasses,
  type PublicItem,
} from "@/lib/lost-found";
import { cn } from "@/lib/utils";

interface ItemCardProps {
  item: PublicItem;
  onClaim?: (item: PublicItem) => void;
}

export function ItemCard({ item, onClaim }: ItemCardProps) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {item.photo_url ? (
          <img
            src={item.photo_url}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <Package className="h-10 w-10" />
          </div>
        )}
        <span
          className={cn(
            "absolute left-3 top-3 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-sm",
            getStatusBadgeClasses(item.status),
          )}
        >
          {STATUS_LABELS[item.status]}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {CATEGORY_LABELS[item.category]}
        </p>
        <h3 className="mt-1 font-display text-lg font-bold text-card-foreground leading-snug">
          {item.title}
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground leading-relaxed">
          {item.description}
        </p>

        <dl className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <dt className="sr-only">Local encontrado</dt>
            <dd className="truncate">{item.location}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-brand" />
            <dt className="sr-only">Data encontrado</dt>
            <dd>Encontrado em {formatBrDate(item.found_date)}</dd>
          </div>
        </dl>

        {onClaim && item.status === "disponivel" && (
          <Button className="mt-4 w-full" onClick={() => onClaim(item)}>
            Reconheci este objeto
          </Button>
        )}
        {onClaim && item.status === "aguardando_retirada" && (
          <p className="mt-4 rounded-lg bg-amber-soft px-3 py-2 text-center text-xs font-medium text-amber-ink">
            Retirada em andamento na secretaria
          </p>
        )}
        {onClaim && item.status === "devolvido" && (
          <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-center text-xs font-medium text-muted-foreground">
            Objeto já devolvido ao dono
          </p>
        )}
      </div>
    </article>
  );
}