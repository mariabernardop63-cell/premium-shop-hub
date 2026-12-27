import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { subscribeLive } from "@/lib/chat";
import { touchPresence } from "@/lib/db";
import { compressImage } from "@/lib/image";
import { authErrorMessage, supabase } from "@/lib/supabase";
import type { OrderRow, ProfileRow } from "@/lib/supabase";
import {
  GOOGLE_START_PATH,
  parseSessionBridgeHash,
  sanitizeOAuthNextPath,
} from "@/lib/google-oauth";

export type AuthResult = { ok: boolean; error?: string; needsCode?: boolean };

const AUTH_TIMEOUT_MS = 25_000;
const TIMEOUT_ERROR =
  "O serviço está a demorar a responder (tempo esgotado). Tenta novamente dentro de um minuto.";

// O envio de email pelo Supabase pode bloquear (SMTP mal configurado) e deixar
// o botão a girar para sempre: aqui cortamos aos 25s com uma mensagem clara.
const guard = (work: () => Promise<AuthResult>): Promise<AuthResult> => {
  const settled = work().then(
    (value) => value,
    (error: unknown) => ({
      ok: false as const,
      error: authErrorMessage(error as { message?: string }),
    }),
  );
  return Promise.race([
    settled,
    new Promise<AuthResult>((resolve) =>
      window.setTimeout(() => resolve({ ok: false, error: TIMEOUT_ERROR }), AUTH_TIMEOUT_MS),
    ),
  ]);
};

type AuthContextValue = {
  user: User | null;
  profile: ProfileRow | null;
  orders: OrderRow[];
  totalSpent: number;
  loading: boolean;
  profileLoaded: boolean;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
    phone?: string | undefined;
  }) => Promise<AuthResult>;
  signIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  signInWithGoogle: (redirectPath?: string) => Promise<AuthResult>;
  verifySignupOtp: (input: { email: string; token: string }) => Promise<AuthResult>;
  resendSignupOtp: (email: string) => Promise<AuthResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  verifyRecoveryOtp: (input: { email: string; token: string }) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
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
  const [profileLoaded, setProfileLoaded] = useState(false);

  const loadAccount = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setProfile(null);
      setOrders([]);
      setProfileLoaded(true);
      return;
    }
    setProfileLoaded(false);
    const [profileResult, ordersResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", nextUser.id).maybeSingle(),
      supabase
        .from("orders")
        .select("*")
        .eq("user_id", nextUser.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    let activeProfile = (profileResult.data as ProfileRow | null) ?? null;
    if (profileResult.error === null && !activeProfile) {
      const metaName =
        (nextUser.user_metadata?.["full_name"] as string | undefined) ??
        (nextUser.user_metadata?.["name"] as string | undefined) ??
        null;
      const metaAvatar =
        (nextUser.user_metadata?.["avatar_url"] as string | undefined) ??
        (nextUser.user_metadata?.["picture"] as string | undefined) ??
        null;
      const metaPhone =
        (nextUser.user_metadata?.["phone"] as string | undefined) ??
        (nextUser.user_metadata?.["whatsapp"] as string | undefined) ??
        null;
      const { data: created } = await supabase
        .from("profiles")
        .upsert(
          {
            id: nextUser.id,
            full_name: metaName,
            avatar_url: metaAvatar,
            email: nextUser.email ?? null,
            ...(metaPhone ? { phone: metaPhone } : {}),
          },
          { onConflict: "id" },
        )
        .select("*")
        .maybeSingle();
      if (created) activeProfile = created as ProfileRow;
    }

    if (profileResult.error === null) setProfile(activeProfile);
    if (ordersResult.error === null) setOrders((ordersResult.data as OrderRow[]) ?? []);
    setProfileLoaded(true);

    // Campanha de convites: se este dispositivo abriu um link /?ref=CODIGO,
    // reclama o convite assim que a sessão e o perfil existirem.
    if (activeProfile) {
      try {
        const pending = window.localStorage.getItem("ag-ref");
        if (pending) {
          const { error } = await supabase.rpc("claim_referral", { p_code: pending });
          if (!error) window.localStorage.removeItem("ag-ref");
        }
      } catch {
        // sem localStorage seguimos sem atribuição de convite
      }
    }
  }, []);

  // Guarda o link de convite aberto neste dispositivo até haver sessão para
  // o reclamar (o registo pode acontecer noutro momento).
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref && ref.trim()) {
        window.localStorage.setItem("ag-ref", ref.trim().toUpperCase());
        const url = new URL(window.location.href);
        url.searchParams.delete("ref");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // sem localStorage/URL não há como guardar o convite
    }
  }, []);

  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      try {
        const bridged = parseSessionBridgeHash(window.location.hash);
        if (bridged) {
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${window.location.search}`,
          );
          const { data } = await supabase.auth.setSession({
            access_token: bridged.accessToken,
            refresh_token: bridged.refreshToken,
          });
          if (!active) return;
          const nextUser = data.session?.user ?? null;
          setUser(nextUser);
          setLoading(false);
          void loadAccount(nextUser);
          return;
        }
      } catch {
        // segue para leitura normal da sessão
      }

      try {
        const { data }: { data: { session: Session | null } } = await supabase.auth.getSession();
        if (!active) return;
        setUser(data.session?.user ?? null);
        setLoading(false);
        void loadAccount(data.session?.user ?? null);
      } catch {
        if (active) setLoading(false);
      }
    };

    void bootstrapSession();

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
      profileLoaded,
      signUp: ({ name, email, password, phone }) =>
        guard(async () => {
          const cleanPhone = phone?.trim() || "";
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: name.trim(),
                ...(cleanPhone ? { phone: cleanPhone, whatsapp: cleanPhone } : {}),
              },
            },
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
        }),
      signIn: ({ email, password }) =>
        guard(async () => {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) return { ok: false, error: authErrorMessage(error) };
          await loadAccount(data.user);
          return { ok: true };
        }),
      signInWithGoogle: (redirectPath = "/conta") =>
        guard(async () => {
          const safePath = sanitizeOAuthNextPath(redirectPath, "/conta");
          try {
            const ctrl = new AbortController();
            const timer = window.setTimeout(() => ctrl.abort(), 2500);
            const probe = await fetch(`${GOOGLE_START_PATH}?mode=check`, {
              cache: "no-store",
              signal: ctrl.signal,
            }).finally(() => window.clearTimeout(timer));

            if (probe.ok) {
              const info = (await probe.json()) as { customDomainReady?: boolean };
              if (info.customDomainReady) {
                window.location.assign(`${GOOGLE_START_PATH}?next=${encodeURIComponent(safePath)}`);
                return { ok: true };
              }
            }
          } catch {
            // fallback automático para Supabase OAuth caso a rota de domínio próprio falhe
          }

          const target = `${window.location.origin}${safePath}`;
          const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: target,
              queryParams: { prompt: "select_account" },
            },
          });
          if (error) return { ok: false, error: authErrorMessage(error) };
          return { ok: true };
        }),
      verifySignupOtp: ({ email, token }) =>
        guard(async () => {
          const { data, error } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: token.trim(),
            type: "signup",
          });
          if (error) return { ok: false, error: authErrorMessage(error) };
          if (data.user) {
            await loadAccount(data.user);
            return { ok: true };
          }
          return {
            ok: false,
            error: "Não foi possível confirmar o código. Verifique e tente novamente.",
          };
        }),
      resendSignupOtp: (email) =>
        guard(async () => {
          const { error } = await supabase.auth.resend({
            type: "signup",
            email: email.trim(),
          });
          if (error) return { ok: false, error: authErrorMessage(error) };
          return { ok: true };
        }),
      sendPasswordReset: (email) =>
        guard(async () => {
          const redirectTo = `${window.location.origin}/recuperar-palavra-passe`;
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
          if (error) return { ok: false, error: authErrorMessage(error) };
          return { ok: true };
        }),
      verifyRecoveryOtp: ({ email, token }) =>
        guard(async () => {
          const { data, error } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: token.trim(),
            type: "recovery",
          });
          if (error) return { ok: false, error: authErrorMessage(error) };
          if (data.user) {
            await loadAccount(data.user);
            return { ok: true };
          }
          return {
            ok: false,
            error: "Não foi possível validar o código de recuperação. Verifique e tente novamente.",
          };
        }),
      updatePassword: (password) =>
        guard(async () => {
          const { error } = await supabase.auth.updateUser({ password });
          if (error) return { ok: false, error: authErrorMessage(error) };
          return { ok: true };
        }),
      async updateProfile(patch) {
        if (!user) return { ok: false, error: "Precisas de iniciar sessão." };
        const { error } = await supabase
          .from("profiles")
          .upsert({ id: user.id, ...patch }, { onConflict: "id" });
        if (error) return { ok: false, error: authErrorMessage(error) };
        if (typeof patch.phone === "string" && patch.phone.trim()) {
          await supabase.auth
            .updateUser({ data: { phone: patch.phone.trim(), whatsapp: patch.phone.trim() } })
            .catch(() => undefined);
        }
        await loadAccount(user);
        return { ok: true };
      },
      async uploadAvatar(file) {
        if (!user) return { ok: false, error: "Precisas de iniciar sessão." };
        const image = await compressImage(file, { maxEdge: 512, quality: 0.82 });
        const extension = image.name.split(".").pop() ?? "jpg";
        const path = `${user.id}/avatar-${Date.now()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, image, { upsert: true, contentType: image.type || "image/jpeg" });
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
        setProfileLoaded(false);
      },
      refresh,
    };
  }, [user, profile, orders, loading, profileLoaded, loadAccount, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return context;
}
