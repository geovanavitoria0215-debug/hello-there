import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "./lost-found";

interface AuthContextValue {
  user: User | null;
  displayName: string;
  role: AppRole;
  isAdmin: boolean;
  isProfessor: boolean;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<AppRole>("aluno");
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        setUser(null);
        setDisplayName("");
        setRole("aluno");
        return;
      }

      const authUser = data.user;
      setUser(authUser);

      const [profileRes, rolesRes] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", authUser.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", authUser.id),
      ]);

      setDisplayName(
        profileRes.data?.display_name ||
          (authUser.user_metadata?.["display_name"] as string | undefined) ||
          authUser.email?.split("@")[0] ||
          "Usuário",
      );

      const roleList = (rolesRes.data ?? []).map((r) => r.role);
      const resolved: AppRole = roleList.includes("admin")
        ? "admin"
        : roleList.includes("professor")
          ? "professor"
          : "aluno";
      setRole(resolved);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void loadCurrentUser();
      void router.invalidate();
      if (event !== "SIGNED_OUT") {
        void queryClient.invalidateQueries();
      }
    });

    return () => subscription.unsubscribe();
  }, [loadCurrentUser, queryClient, router]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setUser(null);
    setDisplayName("");
    setRole("aluno");
    await router.navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  }, [queryClient, router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        displayName,
        role,
        isAdmin: role === "admin",
        isProfessor: role === "professor" || role === "admin",
        loading,
        refreshAuth: loadCurrentUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  }
  return ctx;
}