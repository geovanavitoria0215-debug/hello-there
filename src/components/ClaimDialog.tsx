import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { createClaimSchema, type PublicItem } from "@/lib/lost-found";

interface ClaimDialogProps {
  item: PublicItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: () => void;
}

export function ClaimDialog({ item, onOpenChange, onSubmitted }: ClaimDialogProps) {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !user) return;
    setError(null);

    const parsed = createClaimSchema.safeParse({ item_id: item.id, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados informados.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: insertError } = await supabase.from("claims").insert({
        item_id: parsed.data.item_id,
        requester_id: user.id,
        message: parsed.data.message,
        status: "pendente",
      });
      if (insertError) {
        setError("Não foi possível enviar sua solicitação agora. Tente novamente.");
        return;
      }
      toast.success("Solicitação enviada! A equipe escolar analisará seu pedido.");
      setMessage("");
      onOpenChange(false);
      onSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) {
          setError(null);
          setMessage("");
        }
        onOpenChange(open);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Solicitar devolução</DialogTitle>
          <DialogDescription>
            {item ? `Você reconheceu: ${item.title} (${item.location}).` : ""}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Para proteger a segurança dos alunos, é necessário entrar na sua conta escolar antes de
              solicitar a devolução de um objeto.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button asChild>
                <Link to="/auth" search={{ redirect: "/objetos" }}>
                  Entrar para solicitar
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-lg border border-emerald-brand/25 bg-emerald-soft/70 p-3 text-xs text-emerald-ink flex gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Privacidade garantida: não informe telefone nem endereço. Sua mensagem fica visível
                apenas para a administração confirmar a retirada na secretaria.
              </span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="claim-message">Como podemos confirmar que este objeto é seu?</Label>
              <Textarea
                id="claim-message"
                rows={4}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ex.: Tem meu nome escrito na etiqueta interna, um adesivo verde no zíper ou itens específicos dentro. Informe também sua turma."
              />
              {error && <p className="text-xs font-medium text-destructive">{error}</p>}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Enviando..." : "Enviar solicitação"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}