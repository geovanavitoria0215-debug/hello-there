import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, ShieldCheck, LogOut, User, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SchoolLogo } from "./SchoolLogo";
import { useAuth } from "@/lib/auth-context";
import { ROLE_LABELS } from "@/lib/lost-found";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const { user, displayName, role, isAdmin, loading, signOut } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = (active: boolean) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
      active
        ? "bg-secondary text-primary"
        : "text-foreground/80 hover:bg-secondary/70 hover:text-foreground",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
          <SchoolLogo />
        </Link>

        <nav aria-label="Navegação principal" className="hidden items-center gap-1 md:flex">
          <Link to="/" className={navLinkClass(pathname === "/")}>
            Início
          </Link>
          <Link
            to="/objetos"
            search={{ q: undefined, categoria: undefined, status: undefined }}
            className={navLinkClass(pathname === "/objetos")}
          >
            Objetos achados
          </Link>
          <Link to="/cadastrar" className={navLinkClass(pathname === "/cadastrar")}>
            Cadastrar objeto
          </Link>
          {isAdmin && (
            <Link to="/admin" className={navLinkClass(pathname === "/admin")}>
              Painel admin
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {loading ? (
            <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <User className="h-4 w-4 text-primary" />
                  <span className="max-w-[130px] truncate">{displayName}</span>
                  <Badge variant="secondary" className="text-[11px] font-medium">
                    {ROLE_LABELS[role]}
                  </Badge>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                  <p className="text-xs text-muted-foreground">{ROLE_LABELS[role]}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/minha-conta" className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    Minha conta
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/cadastrar" className="cursor-pointer">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Cadastrar objeto
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin" className="cursor-pointer">
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Painel administrativo
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void signOut()} className="cursor-pointer text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild>
              <Link to="/auth" search={{ redirect: undefined }}>
                Entrar
              </Link>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Abrir menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="text-left">
                  <SchoolLogo />
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1.5" aria-label="Menu móvel">
                <Link to="/" onClick={() => setMobileOpen(false)} className={navLinkClass(pathname === "/")}>
                  Início
                </Link>
                <Link
                  to="/objetos"
                  search={{ q: undefined, categoria: undefined, status: undefined }}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass(pathname === "/objetos")}
                >
                  Objetos achados
                </Link>
                <Link
                  to="/cadastrar"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass(pathname === "/cadastrar")}
                >
                  Cadastrar objeto
                </Link>
                {user && (
                  <Link
                    to="/minha-conta"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass(pathname === "/minha-conta")}
                  >
                    Minha conta ({ROLE_LABELS[role]})
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass(pathname === "/admin")}
                  >
                    Painel administrativo
                  </Link>
                )}
                <div className="mt-4 border-t border-border pt-4">
                  {user ? (
                    <Button
                      variant="outline"
                      className="w-full justify-start text-destructive"
                      onClick={() => {
                        setMobileOpen(false);
                        void signOut();
                      }}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Sair da conta
                    </Button>
                  ) : (
                    <Button asChild className="w-full" onClick={() => setMobileOpen(false)}>
                      <Link to="/auth" search={{ redirect: undefined }}>
                        Entrar ou cadastrar
                      </Link>
                    </Button>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}