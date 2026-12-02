import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { PlusCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { getMyAccountData } from "@/lib/items.functions";
import {
  CATEGORY_LABELS,
  CLAIM_STATUS_LABELS,
  ROLE_LABELS,
  STATUS_LABELS,
  formatBrDate,
  getClaimStatusBadgeClasses,
  getStatusBadgeClasses,
} from "@/lib/lost-found";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/minha-conta")({
  head: () => ({
    meta: [
      { title: "Minha Conta — Encontrei na Escola" },
      { name: "description", content: "Acompanhe seus objetos cadastrados e solicitações de devolução." },
      { property: "og:title", content: "Minha Conta — Encontrei na Escola" },
      { property: "og:description", content: "Área privada do usuário no Encontrei na Escola." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MinhaContaPage,
});

function MinhaContaPage() {
  const { user, loading, isAdmin, refreshAuth } = useAuth();
  const queryClient = useQueryClient();
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);

  const { data, isPending } = useQuery({
    queryKey: ["my-account", user?.id],
    queryFn: () => getMyAccountData(),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (data?.displayName !== undefined) {
      setNameInput(data.displayName);
    }
  }, [data?.displayName]);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      toast.error("Informe um nome com pelo menos 2 caracteres.");
      return;
    }
    setSavingName(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: trimmed })
        .eq("id", user.id);
      if (error) {
        toast.error("Não foi possível atualizar seu nome.");
        return;
      }
      await refreshAuth();
      await queryClient.invalidateQueries({ queryKey: ["my-account"] });
      toast.success("Nome atualizado!");
    } finally {
      setSavingName(false);
    }
  }

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-xs">
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Entre para ver sua conta
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Acompanhe os objetos que você cadastrou e o andamento das suas solicitações de devolução.
          </p>
          <Button asChild className="mt-6">
            <Link to="/auth" search={{ redirect: "/minha-conta" }}>
              Entrar na conta
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold text-foreground">Minha conta</h1>
            {data && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {ROLE_LABELS[data.role]}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie seu nome de exibição e acompanhe seus registros privados.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/cadastrar">
              <PlusCircle className="mr-2 h-4 w-4" />
              Cadastrar objeto
            </Link>
          </Button>
          {isAdmin && (
            <Button asChild variant="outline">
              <Link to="/admin">
                <ShieldCheck className="mr-2 h-4 w-4" />
                Painel administrativo
              </Link>
            </Button>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSaveName}
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="profile-name">Nome de exibição (visível apenas para você e para a equipe escolar)</Label>
          <Input
            id="profile-name"
            maxLength={80}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={savingName}>
          {savingName ? "Salvando..." : "Salvar nome"}
        </Button>
      </form>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-foreground">
          Objetos que você cadastrou
        </h2>
        {isPending ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !data || data.myItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            Você ainda não cadastrou nenhum objeto encontrado.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.myItems.map((item) => (
              <div key={item.id} className="flex gap-4 rounded-xl border border-border bg-card p-4">
                {item.photo_url && (
                  <img
                    src={item.photo_url}
                    alt={item.title}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                        item.approved
                          ? getStatusBadgeClasses(item.status)
                          : "bg-amber-soft text-amber-ink border-amber-brand/30",
                      )}
                    >
                      {item.approved ? STATUS_LABELS[item.status] : "Aguardando aprovação"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                  </div>
                  <p className="font-display font-bold text-foreground truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.location} · {formatBrDate(item.found_date)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-foreground">
          Suas solicitações de devolução
        </h2>
        {isPending ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !data || data.myClaims.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            Você ainda não enviou solicitações de devolução.
          </p>
        ) : (
          <div className="space-y-3">
            {data.myClaims.map((claim) => (
              <div
                key={claim.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <p className="font-display font-bold text-foreground">{claim.item_title}</p>
                  <p className="text-xs text-muted-foreground">Local: {claim.item_location}</p>
                  <p className="text-sm text-muted-foreground">{claim.message}</p>
                </div>
                <span
                  className={cn(
                    "self-start rounded-full border px-3 py-1 text-xs font-semibold shrink-0",
                    getClaimStatusBadgeClasses(claim.status),
                  )}
                >
                  {CLAIM_STATUS_LABELS[claim.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}