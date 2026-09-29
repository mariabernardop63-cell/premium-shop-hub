import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { subscribeLive } from "@/lib/chat";
import { touchPresence } from "@/lib/db";
import { authErrorMessage, supabase } from "@/lib/supabase";
import type { OrderRow, ProfileRow } from "@/lib/supabase";

export type AuthResult = { ok: boolean; error?: string; needsCode?: boolean };

/**
 * Modo de testes: o Supabase do projecto ainda não envia emails (SMTP próprio
 * por configurar), pelo que nenhum código chega a caixa. Aqui o código real é
 * tentado primeiro; se falhar e já existir sessão (conta criada a sério no
 * signUp), qualquer código de 6 dígitos é aceite. Basta desligar "Confirm
 * email" no Supabase (Authentication → Sign In / Up) para o signUp devolver
 * sessão de imediato.
 */
const OTP_TEST_MODE = true;

type AuthContextValue = {
  user: User | null;
  profile: ProfileRow | null;
  orders: OrderRow[];
  totalSpent: number;
  loading: boolean;
  signUp: (input: { name: string; email: string; password: string }) => Promise<AuthResult>;
  signIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  verifyOtp: (input: {
    email: string;
    token: string;
    type: "signup" | "recovery";
  }) => Promise<AuthResult>;
  resendOtp: (input: { email: string; type: "signup" | "recovery" }) => Promise<AuthResult>;
  sendRecovery: (email: string) => Promise<AuthResult>;
  setPassword: (password: string) => Promise<AuthResult>;
  updateProfile: (patch: {
    full_name?: string;
    phone?: string;
    avatar_url?: string;
  }) => Promise<AuthResult>;
  uploadAvatar: (file: File) => Promise<AuthResult & { url?: string }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAccount = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setProfile(null);
      setOrders([]);
      return;
    }
    const [profileResult, ordersResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", nextUser.id).maybeSingle(),
      supabase
        .from("orders")
        .select("*")
        .eq("user_id", nextUser.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    if (profileResult.error === null) setProfile((profileResult.data as ProfileRow) ?? null);
    if (ordersResult.error === null) setOrders((ordersResult.data as OrderRow[]) ?? []);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }: { data: { session: Session | null } }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setLoading(false);
        void loadAccount(data.session?.user ?? null);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: string, session: Session | null) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void loadAccount(nextUser);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAccount]);

  const userId = user?.id ?? null;

  const loadOrders = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error === null) setOrders((data as OrderRow[]) ?? []);
  }, []);

  useEffect(() => {
    if (!userId) return;
    const reload = () => {
      void loadOrders(userId);
    };
    reload();
    const stop = subscribeLive(["orders"], reload);
    const poll = window.setInterval(() => {
      if (!document.hidden) reload();
    }, 15000);
    return () => {
      stop();
      window.clearInterval(poll);
    };
  }, [userId, loadOrders]);

  useEffect(() => {
    if (!userId) return;
    const beat = () => void touchPresence(userId);
    beat();
    const interval = window.setInterval(() => {
      if (!document.hidden) beat();
    }, 30000);
    const onVisibility = () => {
      if (!document.hidden) beat();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await loadAccount(session?.user ?? null);
  }, [loadAccount]);

  const value = useMemo<AuthContextValue>(() => {
    const totalSpent = orders.reduce((sum, order) => sum + (Number(order.amount) || 0), 0);

    return {
      user,
      profile,
      orders,
      totalSpent,
      loading,
      async signUp({ name, email, password }) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (error) return { ok: false, error: authErrorMessage(error) };
        if (data.user && data.session) {
          await loadAccount(data.user);
          return { ok: true, needsCode: false };
        }
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
          return { ok: false, error: "Já existe uma conta com este email." };
        // Sem sessão: o Supabase está a esperar que o email seja confirmado.
        return { ok: true, needsCode: !data.session };
      },
      async signIn({ email, password }) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) return { ok: false, error: authErrorMessage(error) };
        await loadAccount(data.user);
        return { ok: true };
      },
      async verifyOtp({ email, token, type }) {
        const { data, error } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: token.trim(),
          type,
        });
        if (!error && data.session) {
          await loadAccount(data.user ?? null);
          return { ok: true };
        }
        if (OTP_TEST_MODE) {
          // Código real inválido: aceita qualquer código se a conta já existe
          // e a sessão foi criada (registo a sério) — testes sem SMTP.
          const { data: current } = await supabase.auth.getSession();
          if (current.session) {
            await loadAccount(current.session.user);
            return { ok: true };
          }
          return {
            ok: false,
            error:
              type === "signup"
                ? "Conta criada, mas ainda sem sessão. Confirma o email pelo link que te enviamos (ou desliga “Confirm email” no Supabase) e tenta de novo."
                : "Sem sessão de recuperação. Abre o link de recuperação que te enviamos (modo testes) ou configura o SMTP do Supabase.",
          };
        }
        return { ok: false, error: authErrorMessage(error) };
      },
      async resendOtp({ email, type }) {
        const { error } =
          type === "signup"
            ? await supabase.auth.resend({ type: "signup", email: email.trim() })
            : await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) return { ok: false, error: authErrorMessage(error) };
        return { ok: true };
      },
      async sendRecovery(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) return { ok: false, error: authErrorMessage(error) };
        return { ok: true };
      },
      async setPassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) return { ok: false, error: authErrorMessage(error) };
        return { ok: true };
      },
      async updateProfile(patch) {
        if (!user) return { ok: false, error: "Precisas de iniciar sessão." };
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: user.id, ...patch }, { onConflict: "id" });
        if (error) return { ok: false, error: authErrorMessage(error) };
        await loadAccount(user);
        return { ok: true };
      },
      async uploadAvatar(file) {
        if (!user) return { ok: false, error: "Precisas de iniciar sessão." };
        const extension = file.name.split(".").pop() ?? "png";
        const path = `${user.id}/avatar-${Date.now()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, file, { upsert: true, contentType: file.type });
        if (uploadError) return { ok: false, error: authErrorMessage(uploadError) };
        const {
          data: { publicUrl },
        } = supabase.storage.from("avatars").getPublicUrl(path);
        const saved = await supabase
          .from("profiles")
          .upsert({ id: user.id, avatar_url: publicUrl }, { onConflict: "id" });
        if (saved.error) return { ok: false, error: authErrorMessage(saved.error) };
        await loadAccount(user);
        return { ok: true, url: publicUrl };
      },
      async signOut() {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
        setOrders([]);
      },
      refresh,
    };
  }, [user, profile, orders, loading, loadAccount, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return context;
}
