import { Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import { SchoolLogo } from "./SchoolLogo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <SchoolLogo />
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-brand" />
            Privacidade protegida: telefones, endereços e dados pessoais nunca são exibidos publicamente.
          </p>
        </div>
        <nav aria-label="Links do rodapé" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-primary transition-colors">
            Início
          </Link>
          <Link
            to="/objetos"
            search={{ q: undefined, categoria: undefined, status: undefined }}
            className="hover:text-primary transition-colors"
          >
            Objetos achados
          </Link>
          <Link to="/cadastrar" className="hover:text-primary transition-colors">
            Cadastrar objeto
          </Link>
          <Link to="/auth" search={{ redirect: undefined }} className="hover:text-primary transition-colors">
            Entrar
          </Link>
        </nav>
      </div>
    </footer>
  );
}