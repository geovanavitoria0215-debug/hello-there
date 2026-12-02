import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth-context";
import { sanitizeRedirectPath } from "@/lib/lost-found";

const authSearchSchema = z.object({
  redirect: z.string().optional(),
});

const POST_AUTH_REDIRECT_KEY = "encontrei_post_auth_redirect";

export const Route = createFileRoute("/auth")({
  validateSearch: (search) => authSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Entrar — Encontrei na Escola" },
      {
        name: "description",
        content:
          "Acesse sua conta escolar de aluno, professor ou administrador no Encontrei na Escola.",
      },
      { property: "og:title", content: "Entrar — Encontrei na Escola" },
      {
        property: "og:description",
        content: "Entre para cadastrar objetos encontrados e solicitar devoluções.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { user, loading, refreshAuth } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const targetPath = sanitizeRedirectPath(search.redirect);

  useEffect(() => {
    if (!loading && user) {
      const saved = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
      sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
      const dest = sanitizeRedirectPath(saved || targetPath);
      void navigate({ to: dest as "/" });
    }
  }, [loading, user, targetPath, navigate]);

  async function handleOAuth(provider: "google" | "lovable") {
    setError(null);
    setBusy(true);
    try {
      if (targetPath !== "/") {
        sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, targetPath);
      }
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setError("Não foi possível concluir o acesso agora. Tente novamente.");
        return;
      }
      if (result.redirected) return;
      await refreshAuth();
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Informe e-mail e senha.");
      return;
    }
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInError) {
        setError("E-mail ou senha inválidos, ou conta ainda não confirmada por e-mail.");
        return;
      }
      await refreshAuth();
      toast.success("Bem-vindo(a) de volta!");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanName = displayName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      setError("Informe seu nome de exibição (mínimo 2 caracteres).");
      return;
    }
    if (password.length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    setBusy(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { display_name: cleanName },
        },
      });
      if (signUpError) {
        setError("Não foi possível criar sua conta. Verifique o e-mail informado.");
        return;
      }
      if (!data.session) {
        setConfirmationSent(true);
        return;
      }
      await refreshAuth();
      toast.success("Conta criada com sucesso!");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Informe seu e-mail para receber o link de redefinição.");
      return;
    }
    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError("Não foi possível enviar o e-mail de recuperação agora.");
        return;
      }
      toast.success("Enviamos um link de recuperação para o seu e-mail.");
      setTab("login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-foreground sm:text-3xl">
          Acesse o Encontrei na Escola
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Entre para cadastrar objetos encontrados ou solicitar devoluções.
        </p>

        {confirmationSent ? (
          <div className="mt-6 rounded-xl border border-emerald-brand/30 bg-emerald-soft/70 p-5 text-emerald-ink">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Confirme seu e-mail</p>
                <p className="mt-1 text-sm">
                  Enviamos um link de confirmação para <strong>{email}</strong>. Abra o link para
                  ativar sua conta e entrar no site.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void handleOAuth("google")}
                className="h-11 w-full justify-center gap-2.5 border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
              >
                <GoogleLogo />
                Continuar com Google
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void handleOAuth("lovable")}
                className="h-11 w-full justify-center gap-2.5 px-3 text-sm font-medium"
              >
                <LovableMark className="h-[18px] w-[18px]" />
                Continuar com Lovable
              </Button>
            </div>

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>ou com e-mail e senha</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <Tabs value={tab} onValueChange={(v) => { setError(null); setTab(v as "login" | "signup" | "reset"); }}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Entrar</TabsTrigger>
                <TabsTrigger value="signup">Criar conta</TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-5">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">E-mail</Label>
                    <Input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu.nome@escola.edu.br" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Senha</Label>
                      <button type="button" onClick={() => setTab("reset")} className="text-xs font-medium text-primary hover:underline">
                        Esqueci minha senha
                      </button>
                    </div>
                    <Input id="login-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  {error && <p className="text-xs font-medium text-destructive">{error}</p>}
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Entrando..." : "Entrar"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-5">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name">Nome de exibição</Label>
                    <Input id="signup-name" required maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ex.: Maria Clara — 8º B" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">E-mail</Label>
                    <Input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu.nome@escola.edu.br" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password">Senha (mínimo 6 caracteres)</Label>
                    <Input id="signup-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  {error && <p className="text-xs font-medium text-destructive">{error}</p>}
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Criando conta..." : "Criar conta escolar"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="reset" className="mt-5">
                <form onSubmit={handleResetRequest} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-email">E-mail da conta</Label>
                    <Input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  {error && <p className="text-xs font-medium text-destructive">{error}</p>}
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setTab("login")}>
                      Voltar
                    </Button>
                    <Button type="submit" className="flex-1" disabled={busy}>
                      {busy ? "Enviando..." : "Enviar link de recuperação"}
                    </Button>
                  </div>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <aside className="space-y-6 lg:pt-2">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">
            Perfis e permissões na escola
          </h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div className="rounded-xl border border-border bg-secondary/45 p-4">
              <dt className="font-semibold text-foreground">Aluno</dt>
              <dd className="mt-1 text-muted-foreground">
                Consulta objetos, solicita devolução de itens reconhecidos e cadastra objetos
                encontrados (publicados após aprovação).
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-secondary/45 p-4">
              <dt className="font-semibold text-foreground">Professor / Funcionário</dt>
              <dd className="mt-1 text-muted-foreground">
                Publica objetos encontrados diretamente na vitrine escolar sem fila de aprovação.
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-secondary/45 p-4">
              <dt className="font-semibold text-foreground">Administrador</dt>
              <dd className="mt-1 text-muted-foreground">
                Aprova anúncios, gerencia solicitações de devolução, atualiza status, remove
                objetos entregues e define permissões.
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-emerald-brand/25 bg-emerald-soft/60 p-4 text-xs text-emerald-ink leading-relaxed">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-brand" />
          <span>
            Todo novo cadastro inicia como <strong>Aluno</strong>. Perfis de Professor e
            Administrador são concedidos pela equipe gestora para manter a segurança da escola.
          </span>
        </div>
      </aside>
    </div>
  );
}