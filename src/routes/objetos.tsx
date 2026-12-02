import { useMemo, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { PlusCircle, Search, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ItemCard } from "@/components/ItemCard";
import { ClaimDialog } from "@/components/ClaimDialog";
import { listPublicItems } from "@/lib/items.functions";
import {
  ITEM_CATEGORIES,
  filterItems,
  type ItemCategory,
  type ItemStatus,
  type PublicItem,
} from "@/lib/lost-found";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().optional(),
  categoria: z
    .enum(["materiais", "roupas", "garrafas", "acessorios", "eletronicos", "outros"])
    .optional(),
  status: z.enum(["disponivel", "aguardando_retirada", "devolvido"]).optional(),
});

const publicItemsQueryOptions = queryOptions({
  queryKey: ["public-items"],
  queryFn: () => listPublicItems(),
});

export const Route = createFileRoute("/objetos")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Objetos Achados — Encontrei na Escola" },
      {
        name: "description",
        content:
          "Pesquise objetos achados na escola por nome, categoria ou status e solicite a devolução.",
      },
      { property: "og:title", content: "Objetos Achados — Encontrei na Escola" },
      {
        property: "og:description",
        content: "Consulte materiais escolares, roupas, garrafas, acessórios e eletrônicos encontrados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicItemsQueryOptions),
  component: ObjetosPage,
});

function ObjetosPage() {
  const { data: items } = useSuspenseQuery(publicItemsQueryOptions);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const [queryText, setQueryText] = useState(search.q ?? "");
  const [selectedItem, setSelectedItem] = useState<PublicItem | null>(null);

  const activeCategory: ItemCategory | "todas" = search.categoria ?? "todas";
  const activeStatus: ItemStatus | "todos" = search.status ?? "todos";

  const filtered = useMemo(
    () => filterItems(items, queryText, activeCategory, activeStatus),
    [items, queryText, activeCategory, activeStatus],
  );

  function updateSearch(patch: Partial<z.infer<typeof searchSchema>>) {
    void navigate({
      search: (prev) => ({
        q: patch.q !== undefined ? patch.q : prev.q,
        categoria: patch.categoria !== undefined ? patch.categoria : prev.categoria,
        status: patch.status !== undefined ? patch.status : prev.status,
      }),
      replace: true,
    });
  }

  const hasFilters = Boolean(queryText.trim()) || activeCategory !== "todas" || activeStatus !== "todos";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            Objetos achados na escola
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
            Pesquise pelo nome ou filtre por categoria para encontrar o que você perdeu.
          </p>
        </div>
        <Button asChild>
          <Link to="/cadastrar">
            <PlusCircle className="mr-2 h-4 w-4" />
            Cadastrar objeto
          </Link>
        </Button>
      </div>

      <div className="mt-8 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Pesquisar objeto por nome ou categoria"
              placeholder="Pesquisar por nome, categoria ou local (ex.: estojo, garrafa, biblioteca)..."
              value={queryText}
              onChange={(e) => {
                const next = e.target.value;
                setQueryText(next);
                updateSearch({ q: next.trim() || undefined });
              }}
              className="pl-9"
            />
          </div>
          <Select
            value={activeStatus}
            onValueChange={(value) =>
              updateSearch({
                status: value === "todos" ? undefined : (value as ItemStatus),
              })
            }
          >
            <SelectTrigger aria-label="Filtrar por status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              <SelectItem value="disponivel">Disponível</SelectItem>
              <SelectItem value="aguardando_retirada">Aguardando retirada</SelectItem>
              <SelectItem value="devolvido">Devolvido</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            onClick={() => updateSearch({ categoria: undefined })}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
              activeCategory === "todas"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:bg-secondary",
            )}
          >
            Todas as categorias
          </button>
          {ITEM_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => updateSearch({ categoria: cat.value })}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                activeCategory === cat.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:bg-secondary",
              )}
            >
              {cat.label}
            </button>
          ))}
          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQueryText("");
                void navigate({
                  search: { q: undefined, categoria: undefined, status: undefined },
                  replace: true,
                });
              }}
              className="text-muted-foreground"
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        {filtered.length === 1
          ? "1 objeto encontrado"
          : `${filtered.length} objetos encontrados`}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-12 text-center">
          <p className="font-display text-lg font-bold text-foreground">
            Nenhum objeto encontrado com esses filtros
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tente buscar por outro termo ou limpar a categoria selecionada.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <ItemCard key={item.id} item={item} onClaim={setSelectedItem} />
          ))}
        </div>
      )}

      <ClaimDialog item={selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)} />
    </div>
  );
}