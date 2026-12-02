import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ShieldAlert, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/lib/auth-context";
import {
  adminApproveItem,
  adminDeleteItem,
  adminReviewClaim,
  adminSetUserRole,
  adminUpdateItemStatus,
  getAdminDashboard,
} from "@/lib/items.functions";
import {
  CATEGORY_LABELS,
  CLAIM_STATUS_LABELS,
  ROLE_LABELS,
  STATUS_LABELS,
  formatBrDate,
  getClaimStatusBadgeClasses,
  getStatusBadgeClasses,
  type AppRole,
  type ItemStatus,
  type PublicItem,
} from "@/lib/lost-found";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel Administrativo — Encontrei na Escola" },
      { name: "description", content: "Aprove anúncios, atualize status e gerencie devoluções." },
      { property: "og:title", content: "Painel Administrativo — Encontrei na Escola" },
      { property: "og:description", content: "Gestão escolar de achados e perdidos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<PublicItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const approveFn = useServerFn(adminApproveItem);
  const updateStatusFn = useServerFn(adminUpdateItemStatus);
  const deleteFn = useServerFn(adminDeleteItem);
  const reviewClaimFn = useServerFn(adminReviewClaim);
  const setUserRoleFn = useServerFn(adminSetUserRole);

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-dashboard", user?.id],
    queryFn: () => getAdminDashboard(),
    enabled: Boolean(user && isAdmin),
  });

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["public-items"] }),
      queryClient.invalidateQueries({ queryKey: ["my-account"] }),
    ]);
  }

  async function runAction(id: string, task: () => Promise<unknown>, okMessage: string) {
    setBusyId(id);
    try {
      await task();
      await refreshAll();
      toast.success(okMessage);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao concluir ação.");
    } finally {
      setBusyId(null);
    }
  }

  if (!loading && (!user || !isAdmin)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-foreground">
            Acesso restrito à administração
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Apenas administradores da escola podem aprovar anúncios, atualizar status e remover
            objetos entregues.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {!user ? (
              <Button asChild>
                <Link to="/auth" search={{ redirect: "/admin" }}>
                  Entrar como administrador
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link to="/">Voltar ao início</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pendingItems = (data?.items ?? []).filter((i) => !i.approved);
  const approvedItems = (data?.items ?? []).filter((i) => i.approved);
  const pendingClaimsCount = (data?.claims ?? []).filter((c) => c.status === "pendente").length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-12">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-foreground">
          Painel administrativo
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Aprove cadastros pendentes, acompanhe devoluções, atualize status e gerencie permissões.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          Não foi possível carregar os dados administrativos.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Aguardando aprovação</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-amber-ink">
            {pendingItems.length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Disponíveis</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-emerald-brand">
            {approvedItems.filter((i) => i.status === "disponivel").length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Aguardando retirada</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-primary">
            {approvedItems.filter((i) => i.status === "aguardando_retirada").length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Pedidos de devolução abertos</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-foreground">
            {pendingClaimsCount}
          </p>
        </div>
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando painel...</p>
      ) : (
        <Tabs defaultValue="aprovacao" className="space-y-6">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1">
            <TabsTrigger value="aprovacao">Aprovação ({pendingItems.length})</TabsTrigger>
            <TabsTrigger value="objetos">Objetos ({approvedItems.length})</TabsTrigger>
            <TabsTrigger value="solicitacoes">Solicitações ({data?.claims.length ?? 0})</TabsTrigger>
            <TabsTrigger value="usuarios">Permissões ({data?.users.length ?? 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="aprovacao" className="space-y-4">
            {pendingItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhum anúncio pendente de aprovação.
              </p>
            ) : (
              pendingItems.map((item) => (
                <div key={item.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
                  {item.photo_url && (
                    <img src={item.photo_url} alt={item.title} className="h-24 w-28 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold uppercase text-primary">{CATEGORY_LABELS[item.category]}</p>
                    <h3 className="font-display text-lg font-bold text-foreground">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.location} · Encontrado em {formatBrDate(item.found_date)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void runAction(item.id, () => approveFn({ data: { id: item.id } }), "Anúncio aprovado e publicado!")
                      }
                    >
                      <Check className="mr-1.5 h-4 w-4" />
                      Aprovar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={busyId === item.id}
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="mr-1.5 h-4 w-4" />
                      Recusar
                    </Button>
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="objetos" className="space-y-3">
            {approvedItems.map((item) => (
              <div key={item.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center">
                {item.photo_url && (
                  <img src={item.photo_url} alt={item.title} className="h-20 w-24 shrink-0 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold", getStatusBadgeClasses(item.status))}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    <span className="text-xs text-muted-foreground">{CATEGORY_LABELS[item.category]}</span>
                  </div>
                  <h3 className="font-display font-bold text-foreground">{item.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {item.location} · {formatBrDate(item.found_date)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={item.status}
                    disabled={busyId === item.id}
                    onValueChange={(value) =>
                      void runAction(
                        item.id,
                        () => updateStatusFn({ data: { id: item.id, status: value as ItemStatus } }),
                        "Status atualizado!",
                      )
                    }
                  >
                    <SelectTrigger className="w-48" aria-label={`Status de ${item.title}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="disponivel">Disponível</SelectItem>
                      <SelectItem value="aguardando_retirada">Aguardando retirada</SelectItem>
                      <SelectItem value="devolvido">Devolvido</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant={item.status === "devolvido" ? "destructive" : "outline"}
                    disabled={busyId === item.id}
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Remover
                  </Button>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="solicitacoes" className="space-y-3">
            {!data || data.claims.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhuma solicitação de devolução registrada.
              </p>
            ) : (
              data.claims.map((claim) => (
                <div key={claim.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold", getClaimStatusBadgeClasses(claim.status))}>
                        {CLAIM_STATUS_LABELS[claim.status]}
                      </span>
                      <span className="text-xs text-muted-foreground">Solicitante: {claim.requester_name}</span>
                    </div>
                    <p className="font-display font-bold text-foreground">{claim.item_title}</p>
                    <p className="text-sm text-muted-foreground">{claim.message}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {claim.status === "pendente" && (
                      <>
                        <Button
                          size="sm"
                          disabled={busyId === claim.id}
                          onClick={() =>
                            void runAction(
                              claim.id,
                              () => reviewClaimFn({ data: { claimId: claim.id, itemId: claim.item_id, decision: "aprovada" } }),
                              "Retirada liberada e objeto marcado como aguardando retirada!",
                            )
                          }
                        >
                          <Check className="mr-1.5 h-4 w-4" />
                          Liberar retirada
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === claim.id}
                          onClick={() =>
                            void runAction(
                              claim.id,
                              () => reviewClaimFn({ data: { claimId: claim.id, itemId: claim.item_id, decision: "recusada" } }),
                              "Solicitação recusada.",
                            )
                          }
                        >
                          <X className="mr-1.5 h-4 w-4" />
                          Recusar
                        </Button>
                      </>
                    )}
                    {claim.status === "aprovada" && claim.item_status !== "devolvido" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === claim.id}
                        onClick={() =>
                          void runAction(
                            claim.id,
                            () => updateStatusFn({ data: { id: claim.item_id, status: "devolvido" } }),
                            "Devolução confirmada!",
                          )
                        }
                      >
                        Confirmar devolução
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="usuarios" className="space-y-3">
            {(data?.users ?? []).map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
                <div>
                  <p className="font-semibold text-foreground">{u.display_name}</p>
                  <p className="text-xs text-muted-foreground">Papel atual: {ROLE_LABELS[u.role]}</p>
                </div>
                <Select
                  value={u.role}
                  disabled={busyId === u.id}
                  onValueChange={(value) =>
                    void runAction(
                      u.id,
                      () => setUserRoleFn({ data: { targetUserId: u.id, role: value as AppRole } }),
                      "Permissão atualizada!",
                    )
                  }
                >
                  <SelectTrigger className="w-44" aria-label={`Papel de ${u.display_name}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aluno">Aluno</SelectItem>
                    <SelectItem value="professor">Professor</SelectItem>
                    <SelectItem value="admin">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ))}
          </TabsContent>
        </Tabs>
      )}

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover objeto do sistema?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `Esta ação removerá "${deleteTarget.title}" permanentemente do Encontrei na Escola.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deleteTarget) return;
                const target = deleteTarget;
                setDeleteTarget(null);
                void runAction(target.id, () => deleteFn({ data: { id: target.id } }), "Objeto removido.");
              }}
            >
              Confirmar remoção
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}