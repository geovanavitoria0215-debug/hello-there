import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type ItemCategory = Database["public"]["Enums"]["item_category"];
export type ItemStatus = Database["public"]["Enums"]["item_status"];
export type ClaimStatus = Database["public"]["Enums"]["claim_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export interface PublicItem {
  id: string;
  title: string;
  description: string;
  category: ItemCategory;
  location: string;
  found_date: string;
  photo_url: string | null;
  status: ItemStatus;
  approved: boolean;
  created_at: string;
}

export interface ClaimRecord {
  id: string;
  item_id: string;
  item_title: string;
  item_location: string;
  item_status: ItemStatus;
  requester_name: string;
  message: string;
  status: ClaimStatus;
  created_at: string;
}

export interface AdminUserRecord {
  id: string;
  display_name: string;
  role: AppRole;
  created_at: string;
}

export const ITEM_CATEGORIES: ReadonlyArray<{ value: ItemCategory; label: string }> = [
  { value: "materiais", label: "Materiais escolares" },
  { value: "roupas", label: "Roupas" },
  { value: "garrafas", label: "Garrafas" },
  { value: "acessorios", label: "Acessórios" },
  { value: "eletronicos", label: "Eletrônicos" },
  { value: "outros", label: "Outros" },
] as const;

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  materiais: "Materiais escolares",
  roupas: "Roupas",
  garrafas: "Garrafas",
  acessorios: "Acessórios",
  eletronicos: "Eletrônicos",
  outros: "Outros",
};

export const STATUS_LABELS: Record<ItemStatus, string> = {
  disponivel: "Disponível",
  aguardando_retirada: "Aguardando retirada",
  devolvido: "Devolvido",
};

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
  pendente: "Em análise",
  aprovada: "Retirada liberada",
  recusada: "Não confirmada",
};

export const ROLE_LABELS: Record<AppRole, string> = {
  aluno: "Aluno",
  professor: "Professor",
  admin: "Administrador",
};

export function getStatusBadgeClasses(status: ItemStatus): string {
  switch (status) {
    case "disponivel":
      return "bg-emerald-soft text-emerald-ink border-emerald-brand/25";
    case "aguardando_retirada":
      return "bg-amber-soft text-amber-ink border-amber-brand/30";
    case "devolvido":
      return "bg-muted text-muted-foreground border-border";
  }
}

export function getClaimStatusBadgeClasses(status: ClaimStatus): string {
  switch (status) {
    case "pendente":
      return "bg-amber-soft text-amber-ink border-amber-brand/30";
    case "aprovada":
      return "bg-emerald-soft text-emerald-ink border-emerald-brand/25";
    case "recusada":
      return "bg-destructive/10 text-destructive border-destructive/25";
  }
}

export function formatBrDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return "Envie uma foto em formato JPG, PNG ou WebP.";
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return "A foto deve ter no máximo 5 MB.";
  }
  return null;
}

export const createItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Informe o nome do objeto (mínimo 2 caracteres).")
    .max(80, "O nome pode ter no máximo 80 caracteres."),
  category: z.enum(["materiais", "roupas", "garrafas", "acessorios", "eletronicos", "outros"]),
  description: z
    .string()
    .trim()
    .min(5, "Descreva o objeto com pelo menos 5 caracteres.")
    .max(500, "A descrição pode ter no máximo 500 caracteres."),
  location: z
    .string()
    .trim()
    .min(2, "Informe o local da escola onde foi encontrado.")
    .max(100, "O local pode ter no máximo 100 caracteres."),
  found_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Selecione uma data válida.")
    .refine((value) => value <= getTodayIsoDate(), "A data não pode estar no futuro."),
});

export const createClaimSchema = z.object({
  item_id: z.string().uuid("Objeto inválido."),
  message: z
    .string()
    .trim()
    .min(10, "Descreva detalhes que comprovem que o objeto é seu (mínimo 10 caracteres).")
    .max(500, "A mensagem pode ter no máximo 500 caracteres."),
});

export function sanitizeRedirectPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export function filterItems(
  items: PublicItem[],
  query: string,
  category: ItemCategory | "todas",
  status: ItemStatus | "todos",
): PublicItem[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== "todas" && item.category !== category) return false;
    if (status !== "todos" && item.status !== status) return false;
    if (!normalized) return true;
    const categoryLabel = CATEGORY_LABELS[item.category].toLowerCase();
    return (
      item.title.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.location.toLowerCase().includes(normalized) ||
      categoryLabel.includes(normalized)
    );
  });
}