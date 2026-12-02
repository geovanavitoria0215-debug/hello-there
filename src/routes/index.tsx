import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, PlusCircle, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ItemCard } from "@/components/ItemCard";
import { ClaimDialog } from "@/components/ClaimDialog";
import { listPublicItems } from "@/lib/items.functions";
import { ITEM_CATEGORIES, type PublicItem } from "@/lib/lost-found";

const publicItemsQueryOptions = queryOptions({
  queryKey: ["public-items"],
  queryFn: () => listPublicItems(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Encontrei na Escola — Achados e Perdidos Escolar" },
      {
        name: "description",
        content:
          "Encontre objetos perdidos na escola, cadastre itens encontrados e solicite devolução com segurança e privacidade.",
      },
      { property: "og:title", content: "Encontrei na Escola — Achados e Perdidos Escolar" },
      {
        property: "og:description",
        content:
          "Facilitamos a comunicação entre alunos, professores e funcionários para localizar e recuperar objetos perdidos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicItemsQueryOptions),
  component: HomePage,
});

function HomePage() {
  const { data: items } = useSuspenseQuery(publicItemsQueryOptions);
  const [selectedItem, setSelectedItem] = useState<PublicItem | null>(null);
  const recentItems = items.slice(0, 6);

  return (
    <>
      <section className="relative overflow-hidden bg-hero-scrim">
        <img
          src="/images/hero-school.jpg"
          alt="Corredor escolar iluminado com armários azuis"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-hero-scrim/95 via-hero-scrim/80 to-hero-scrim/45"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:py-32">
          <p className="inline-flex items-center gap-2 rounded-full border border-hero-foreground/20 bg-hero-foreground/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-hero-foreground backdrop-blur-sm">
            Achados e Perdidos Escolar
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-extrabold tracking-tight text-hero-foreground sm:text-6xl leading-[1.06]">
            Perdeu algo na escola? A gente ajuda a encontrar.
          </h1>
          <p className="mt-5 max-w-2xl text-base text-hero-foreground/85 sm:text-lg leading-relaxed">
            O Encontrei na Escola conecta alunos, professores e funcionários para localizar,
            cadastrar e devolver objetos perdidos de forma simples e com total proteção aos dados
            dos estudantes.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 px-6 text-base shadow-sm">
              <Link
                to="/objetos"
                search={{ q: undefined, categoria: undefined, status: undefined }}
              >
                <Search className="mr-2 h-4 w-4" />
                Ver objetos achados
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="h-12 px-6 text-base"
            >
              <Link to="/cadastrar">
                <PlusCircle className="mr-2 h-4 w-4" />
                Cadastrar objeto encontrado
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-secondary/45">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-bold text-foreground">
              Busque por categoria
            </h2>
            <div className="flex flex-wrap gap-2">
              {ITEM_CATEGORIES.map((cat) => (
                <Link
                  key={cat.value}
                  to="/objetos"
                  search={{ q: undefined, categoria: cat.value, status: undefined }}
                  className="rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                >
                  {cat.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Últimos objetos encontrados
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Reconheceu algum item? Clique para solicitar a devolução na secretaria escolar.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link
              to="/objetos"
              search={{ q: undefined, categoria: undefined, status: undefined }}
            >
              Ver todos os objetos
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>

        {recentItems.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            Nenhum objeto publicado no momento.
          </p>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard key={item.id} item={item} onClaim={setSelectedItem} />
            ))}
          </div>
        )}
      </section>

      <section className="border-t border-border bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Como funciona na escola
          </h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            <div>
              <span className="font-display text-3xl font-extrabold text-primary">01</span>
              <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                Encontrou um objeto?
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                Cadastre a foto, o local e a data em poucos segundos e entregue o objeto na
                secretaria ou coordenação.
              </p>
            </div>
            <div>
              <span className="font-display text-3xl font-extrabold text-emerald-brand">02</span>
              <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                Reconheceu o que perdeu?
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                Pesquise pelo nome ou categoria e envie detalhes que comprovem que o item pertence
                a você.
              </p>
            </div>
            <div>
              <span className="font-display text-3xl font-extrabold text-primary">03</span>
              <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                Retire com segurança
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                A administração valida o pedido, libera a retirada e atualiza o status do objeto
                para devolvido.
              </p>
            </div>
          </div>

          <div className="mt-10 flex items-start gap-3 rounded-xl border border-emerald-brand/25 bg-emerald-soft/60 p-4 sm:items-center sm:p-5">
            <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-brand" />
            <p className="text-sm text-emerald-ink leading-relaxed">
              <strong>Proteção de dados dos alunos:</strong> telefones, endereços e informações
              pessoais nunca são exibidos publicamente. Toda comunicação e retirada acontece dentro
              da escola.
            </p>
          </div>
        </div>
      </section>

      <ClaimDialog item={selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)} />
    </>
  );
}
