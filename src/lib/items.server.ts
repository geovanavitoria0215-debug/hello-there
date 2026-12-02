import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PublicItem } from "./lost-found";

type RawItemRow = Pick<
  Database["public"]["Tables"]["items"]["Row"],
  | "id"
  | "title"
  | "description"
  | "category"
  | "location"
  | "found_date"
  | "photo_path"
  | "status"
  | "approved"
  | "created_at"
>;

export function createPublicSupabaseClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Configuração do servidor indisponível.");
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, name) => headers.set(name, value));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function toBrowserStorageUrl(signedUrl: string): string {
  const publicBase = (
    import.meta.env["VITE_SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    ""
  ).replace(/\/+$/, "");
  const serverBase = (process.env["SUPABASE_URL"] || "").replace(/\/+$/, "");
  if (publicBase && serverBase && publicBase !== serverBase && signedUrl.startsWith(serverBase)) {
    return publicBase + signedUrl.slice(serverBase.length);
  }
  return signedUrl;
}

export async function hydrateItemsWithPhotos(rows: RawItemRow[]): Promise<PublicItem[]> {
  const storagePaths = Array.from(
    new Set(
      rows
        .map((r) => r.photo_path)
        .filter((p): p is string => Boolean(p && !p.startsWith("/") && !p.startsWith("http"))),
    ),
  );

  const signedMap = new Map<string, string>();
  if (storagePaths.length > 0) {
    const { data } = await supabaseAdmin.storage
      .from("item-photos")
      .createSignedUrls(storagePaths, 3600);
    if (data) {
      for (const entry of data) {
        if (entry.path && entry.signedUrl) {
          signedMap.set(entry.path, toBrowserStorageUrl(entry.signedUrl));
        }
      }
    }
  }

  return rows.map((row) => {
    let photo_url: string | null = null;
    if (row.photo_path) {
      if (row.photo_path.startsWith("/") || row.photo_path.startsWith("http")) {
        photo_url = row.photo_path;
      } else {
        photo_url = signedMap.get(row.photo_path) ?? null;
      }
    }
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      location: row.location,
      found_date: row.found_date,
      photo_url,
      status: row.status,
      approved: row.approved,
      created_at: row.created_at,
    };
  });
}

export async function removeStoragePhotoIfUploaded(photoPath: string | null) {
  if (!photoPath || photoPath.startsWith("/") || photoPath.startsWith("http")) return;
  await supabaseAdmin.storage.from("item-photos").remove([photoPath]);
}