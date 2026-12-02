import { describe, expect, it } from "vitest";
import {
  createClaimSchema,
  createItemSchema,
  filterItems,
  formatBrDate,
  sanitizeRedirectPath,
  validateImageFile,
  type PublicItem,
} from "@/lib/lost-found";

const SAMPLE_ITEMS: PublicItem[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Estojo azul com lápis de cor",
    description: "Estojo de tecido azul-marinho.",
    category: "materiais",
    location: "Sala 7B",
    found_date: "2026-11-28",
    photo_url: "/images/items/estojo-azul.jpg",
    status: "disponivel",
    approved: true,
    created_at: "2026-11-28T10:00:00Z",
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    title: "Garrafa térmica azul",
    description: "Garrafa térmica de inox.",
    category: "garrafas",
    location: "Refeitório",
    found_date: "2026-11-26",
    photo_url: "/images/items/garrafa-termica.jpg",
    status: "aguardando_retirada",
    approved: true,
    created_at: "2026-11-26T10:00:00Z",
  },
  {
    id: "33333333-3333-3333-3333-333333333333",
    title: "Guarda-chuva azul",
    description: "Guarda-chuva compacto.",
    category: "outros",
    location: "Portaria",
    found_date: "2026-11-20",
    photo_url: "/images/items/guarda-chuva.jpg",
    status: "devolvido",
    approved: true,
    created_at: "2026-11-20T10:00:00Z",
  },
];

describe("Regras do Encontrei na Escola", () => {
  it("filtra objetos por nome, categoria e status", () => {
    expect(filterItems(SAMPLE_ITEMS, "estojo", "todas", "todos")).toHaveLength(1);
    expect(filterItems(SAMPLE_ITEMS, "", "garrafas", "todos")).toHaveLength(1);
    expect(filterItems(SAMPLE_ITEMS, "materiais escolares", "todas", "todos")).toHaveLength(1);
    expect(filterItems(SAMPLE_ITEMS, "", "todas", "devolvido")).toHaveLength(1);
  });

  it("rejeita cadastro com data no futuro ou campos curtos demais", () => {
    const future = createItemSchema.safeParse({
      title: "Mochila",
      category: "outros",
      description: "Mochila azul encontrada no pátio.",
      location: "Pátio",
      found_date: "2099-01-01",
    });
    expect(future.success).toBe(false);

    const shortTitle = createItemSchema.safeParse({
      title: "A",
      category: "outros",
      description: "Descrição válida do objeto.",
      location: "Biblioteca",
      found_date: "2026-11-20",
    });
    expect(shortTitle.success).toBe(false);
  });

  it("exige descrição mínima na solicitação de devolução", () => {
    const tooShort = createClaimSchema.safeParse({
      item_id: "11111111-1111-4111-8111-111111111111",
      message: "É meu",
    });
    expect(tooShort.success).toBe(false);

    const valid = createClaimSchema.safeParse({
      item_id: "11111111-1111-4111-8111-111111111111",
      message: "Tem um adesivo verde no zíper e um apontador amarelo dentro.",
    });
    expect(valid.success).toBe(true);
  });

  it("valida tipo e tamanho das fotos enviadas", () => {
    const invalidType = new File(["abc"], "doc.pdf", { type: "application/pdf" });
    expect(validateImageFile(invalidType)).not.toBeNull();

    const validImg = new File(["abc"], "foto.jpg", { type: "image/jpeg" });
    expect(validateImageFile(validImg)).toBeNull();
  });

  it("bloqueia redirecionamentos externos e formata datas brasileiras", () => {
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/cadastrar")).toBe("/cadastrar");
    expect(formatBrDate("2026-11-28")).toBe("28/11/2026");
  });
});