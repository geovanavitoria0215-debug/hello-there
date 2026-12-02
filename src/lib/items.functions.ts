import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AdminUserRecord, AppRole, ClaimRecord, PublicItem } from "./lost-found";

const ITEM_PUBLIC_COLUMNS =
  "id, title, description, category, location, found_date, photo_path, status, approved, created_at";

export const listPublicItems = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicItem[]> => {
    const { createPublicSupabaseClient, hydrateItemsWithPhotos } = await import("./items.server");
    const supabasePublic = createPublicSupabaseClient();
    const { data, error } = await supabasePublic
      .from("items")
      .select(ITEM_PUBLIC_COLUMNS)
      .eq("approved", true)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Erro ao listar objetos públicos:", error);
      return [];
    }
    return hydrateItemsWithPhotos(data ?? []);
  },
);

export const getMyAccountData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      displayName: string;
      role: AppRole;
      myItems: PublicItem[];
      myClaims: ClaimRecord[];
    }> => {
      const { hydrateItemsWithPhotos } = await import("./items.server");
      const { supabase, userId } = context;

      const [profileRes, rolesRes, itemsRes, claimsRes] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
        supabase
          .from("items")
          .select(ITEM_PUBLIC_COLUMNS)
          .eq("reporter_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("claims")
          .select("id, item_id, message, status, created_at, items(title, location, status)")
          .eq("requester_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      const roleList = (rolesRes.data ?? []).map((r) => r.role);
      const role: AppRole = roleList.includes("admin")
        ? "admin"
        : roleList.includes("professor")
          ? "professor"
          : "aluno";

      const myItems = await hydrateItemsWithPhotos(itemsRes.data ?? []);
      const displayName = profileRes.data?.display_name ?? "";

      const myClaims: ClaimRecord[] = (claimsRes.data ?? []).map((row) => {
        const linkedItem = Array.isArray(row.items) ? row.items[0] : row.items;
        return {
          id: row.id,
          item_id: row.item_id,
          item_title: linkedItem?.title ?? "Objeto removido",
          item_location: linkedItem?.location ?? "—",
          item_status: linkedItem?.status ?? "devolvido",
          requester_name: displayName || "Você",
          message: row.message,
          status: row.status,
          created_at: row.created_at,
        };
      });

      return { displayName, role, myItems, myClaims };
    },
  );

export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      items: PublicItem[];
      claims: ClaimRecord[];
      users: AdminUserRecord[];
    }> => {
      const { supabase, userId } = context;
      const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (roleError || !isAdmin) {
        throw new Error("Acesso restrito a administradores.");
      }

      const { hydrateItemsWithPhotos } = await import("./items.server");
      const [itemsRes, claimsRes, profilesRes, rolesRes] = await Promise.all([
        supabase
          .from("items")
          .select(ITEM_PUBLIC_COLUMNS)
          .order("approved", { ascending: true })
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("claims")
          .select(
            "id, item_id, requester_id, message, status, created_at, items(title, location, status)",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("profiles")
          .select("id, display_name, created_at")
          .order("created_at", { ascending: false })
          .limit(150),
        supabase.from("user_roles").select("user_id, role").limit(300),
      ]);

      const profileNameMap = new Map<string, string>();
      for (const p of profilesRes.data ?? []) {
        profileNameMap.set(p.id, p.display_name || "Usuário sem nome");
      }

      const rolesByUser = new Map<string, AppRole[]>();
      for (const r of rolesRes.data ?? []) {
        const existing = rolesByUser.get(r.user_id) ?? [];
        existing.push(r.role);
        rolesByUser.set(r.user_id, existing);
      }

      const items = await hydrateItemsWithPhotos(itemsRes.data ?? []);
      const claims: ClaimRecord[] = (claimsRes.data ?? []).map((row) => {
        const linkedItem = Array.isArray(row.items) ? row.items[0] : row.items;
        return {
          id: row.id,
          item_id: row.item_id,
          item_title: linkedItem?.title ?? "Objeto removido",
          item_location: linkedItem?.location ?? "—",
          item_status: linkedItem?.status ?? "devolvido",
          requester_name: profileNameMap.get(row.requester_id) ?? "Usuário da escola",
          message: row.message,
          status: row.status,
          created_at: row.created_at,
        };
      });

      const users: AdminUserRecord[] = (profilesRes.data ?? []).map((p) => {
        const list = rolesByUser.get(p.id) ?? ["aluno"];
        const highest: AppRole = list.includes("admin")
          ? "admin"
          : list.includes("professor")
            ? "professor"
            : "aluno";
        return {
          id: p.id,
          display_name: p.display_name || "Usuário sem nome",
          role: highest,
          created_at: p.created_at,
        };
      });

      return { items, claims, users };
    },
  );

export const adminApproveItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso restrito a administradores.");

    const { error } = await supabase.from("items").update({ approved: true }).eq("id", data.id);
    if (error) throw new Error("Não foi possível aprovar o anúncio.");
    return { ok: true };
  });

export const adminUpdateItemStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["disponivel", "aguardando_retirada", "devolvido"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso restrito a administradores.");

    const { error } = await supabase
      .from("items")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error("Não foi possível atualizar o status.");
    return { ok: true };
  });

export const adminDeleteItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso restrito a administradores.");

    const { data: existing } = await supabase
      .from("items")
      .select("photo_path")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await supabase.from("items").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível remover o objeto.");

    if (existing?.photo_path) {
      const { removeStoragePhotoIfUploaded } = await import("./items.server");
      await removeStoragePhotoIfUploaded(existing.photo_path);
    }
    return { ok: true };
  });

export const adminReviewClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        claimId: z.string().uuid(),
        itemId: z.string().uuid(),
        decision: z.enum(["aprovada", "recusada"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso restrito a administradores.");

    const { error: claimError } = await supabase
      .from("claims")
      .update({ status: data.decision })
      .eq("id", data.claimId);
    if (claimError) throw new Error("Não foi possível atualizar a solicitação.");

    if (data.decision === "aprovada") {
      await supabase
        .from("items")
        .update({ status: "aguardando_retirada" })
        .eq("id", data.itemId);
    }
    return { ok: true };
  });

export const adminSetUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        targetUserId: z.string().uuid(),
        role: z.enum(["aluno", "professor", "admin"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso restrito a administradores.");

    if (data.targetUserId === userId && data.role !== "admin") {
      throw new Error("Você não pode remover seu próprio acesso de administrador.");
    }

    const { error: delError } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", data.targetUserId);
    if (delError) throw new Error("Não foi possível atualizar a permissão.");

    const { error: insError } = await supabase
      .from("user_roles")
      .insert({ user_id: data.targetUserId, role: data.role });
    if (insError) throw new Error("Não foi possível atribuir o novo papel.");

    return { ok: true };
  });