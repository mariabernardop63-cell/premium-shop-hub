import type { Account, Phone } from "@/lib/catalog";
import { internalError } from "@/lib/errors";
import { compressImage } from "@/lib/image";
import { publicSupabase, supabase } from "@/lib/supabase";

export type Spec = { label: string; value: string };

export type ProductRow = {
  id: string;
  name: string;
  brand: string;
  price: string;
  condition: string;
  origin: string;
  description: string;
  bio: string;
  card_image: string;
  hero_image: string;
  gallery: string[];
  specs: Spec[];
  features: string[];
  featured: boolean;
  active: boolean;
  position: number;
  created_at?: string;
  updated_at?: string;
};

export type AccountRow = {
  id: string;
  name: string;
  game: string;
  game_label: string;
  account_id: string;
  level: number;
  created_year: number;
  region: string;
  prime: string;
  price: string;
  status: string;
  summary: string;
  description: string;
  highlights: string[];
  card_image: string;
  hero_image: string;
  gallery: string[];
  featured: boolean;
  active: boolean;
  negotiable: boolean;
  position: number;
  created_at?: string;
  updated_at?: string;
};

export type NoteRow = {
  id: string;
  name: string;
  email: string;
  password: string;
  extra: string;
  saved_at?: string;
  created_at?: string;
  updated_at?: string;
};

export type ProfileAccount = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  last_seen: string | null;
  created_at: string;
};

export type AdminOrder = {
  id: string;
  user_id: string | null;
  ref: string | null;
  title: string | null;
  kind: string | null;
  item_id: string | null;
  item_name: string | null;
  item_image: string | null;
  item_subtitle: string | null;
  qty: number | null;
  unit_price: number | null;
  freight: number | null;
  amount: number | null;
  status: string | null;
  buyer_name: string | null;
  buyer_email: string | null;
  buyer_phone: string | null;
  country: string | null;
  province: string | null;
  district: string | null;
  neighbourhood: string | null;
  game_id: string | null;
  zone_id: string | null;
  payment_method: string | null;
  proof_message: string | null;
  proof_file_name: string | null;
  proof_image_url: string | null;
  note: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type CreateOrderInput = {
  userId: string | null;
  ref: string;
  kind: "produto" | "recarga" | "conta" | "venda";
  item: { id: string; name: string; subtitle?: string | undefined; image?: string | undefined };
  qty: number;
  unitPrice: number;
  freight: number;
  amount: number;
  buyerName: string | null;
  buyerEmail: string | null;
  buyerPhone: string;
  province?: string | undefined;
  district?: string | undefined;
  neighbourhood?: string | undefined;
  gameId?: string | undefined;
  zoneId?: string | undefined;
  paymentMethod: string;
  proofMessage?: string | undefined;
  proofFileName?: string | undefined;
  proofImageUrl?: string | undefined;
  note?: string | undefined;
};

export type DbResult = { ok: boolean; error?: string };

// O texto real do erro fica na consola; o utilizador vê só uma mensagem segura.
const message = (value: unknown): string => internalError(value);

async function selectAll<T>(
  table: string,
  ordering?: { column: string; ascending?: boolean },
): Promise<T[] | null> {
  try {
    let query = supabase.from(table).select("*");
    if (ordering) query = query.order(ordering.column, { ascending: ordering.ascending ?? true });
    const { data, error } = await query;
    if (error) return null;
    return (data ?? []) as T[];
  } catch {
    return null;
  }
}

export async function fetchProducts(activeOnly = false): Promise<ProductRow[] | null> {
  try {
    let query = publicSupabase.from("products").select("*");
    if (activeOnly) query = query.eq("active", true);
    const { data, error } = await query.order("position", { ascending: true });
    if (error) return null;
    return (data ?? []) as ProductRow[];
  } catch {
    return null;
  }
}

export async function fetchAccounts(activeOnly = false): Promise<AccountRow[] | null> {
  try {
    let query = publicSupabase.from("accounts").select("*");
    if (activeOnly) query = query.eq("active", true);
    const { data, error } = await query.order("position", { ascending: true });
    if (error) return null;
    return (data ?? []) as AccountRow[];
  } catch {
    return null;
  }
}

export const fetchNotes = () =>
  selectAll<NoteRow>("notes", { column: "saved_at", ascending: false });
export const fetchProfiles = () =>
  selectAll<ProfileAccount>("profiles", { column: "created_at", ascending: false });
export const fetchOrders = () =>
  selectAll<AdminOrder>("orders", { column: "created_at", ascending: false });

/**
 * Encomendas de um único utilizador — usado em componentes públicos para não
 * puxar a tabela inteira (com dados de outros clientes) para o browser.
 */
export async function fetchUserOrders(userId: string): Promise<AdminOrder[] | null> {
  if (!userId) return [];
  try {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) return null;
    return (data ?? []) as AdminOrder[];
  } catch {
    return null;
  }
}

const toSpecs = (value: unknown): Spec[] => {
  if (Array.isArray(value)) return value as Spec[];
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as Spec[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

const toList = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : []);

export const rowToPhone = (row: ProductRow): Phone => ({
  id: row.id,
  name: row.name,
  brand: row.brand,
  detail: row.bio,
  price: row.price,
  image: row.hero_image || row.card_image,
  cardImage: row.card_image || undefined,
  gallery: toList(row.gallery).length > 0 ? toList(row.gallery) : undefined,
  condition: row.condition === "2mao" ? "2mao" : "novo",
  description: row.description,
  specs: toSpecs(row.specs),
  features: toList(row.features),
});

export const rowToAccount = (row: AccountRow): Account => ({
  id: row.id,
  name: row.name,
  game: row.game,
  gameLabel: row.game_label,
  accountId: row.account_id ?? "",
  level: Number(row.level) || 0,
  created: Number(row.created_year) || 0,
  region: row.region,
  prime: row.prime,
  price: row.price,
  image: row.hero_image || row.card_image,
  cardImage: row.card_image || undefined,
  status: row.status,
  summary: row.summary,
  description: row.description,
  highlights: toList(row.highlights),
  gallery: toList(row.gallery),
  negotiable: row.negotiable !== false,
});

export async function saveProduct(row: ProductRow): Promise<DbResult> {
  try {
    const { error } = await publicSupabase.from("products").upsert(row, { onConflict: "id" });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function removeProduct(id: string): Promise<DbResult> {
  try {
    const { data, error } = await publicSupabase
      .from("products")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) return { ok: false, error: message(error) };
    if (!data || data.length === 0)
      return {
        ok: false,
        error:
          "O Supabase não removeu o artigo — corre o schema.sql no SQL Editor e tenta de novo.",
      };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function saveAccount(row: AccountRow): Promise<DbResult> {
  try {
    const { error } = await publicSupabase.from("accounts").upsert(row, { onConflict: "id" });
    if (error) {
      const raw = (error as { message?: unknown }).message;
      return {
        ok: false,
        error:
          typeof raw === "string" && raw.includes("account_id")
            ? 'Falta a coluna "account_id" — corre o schema.sql no SQL Editor do Supabase e tenta de novo.'
            : message(error),
      };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function removeAccount(id: string): Promise<DbResult> {
  try {
    const { data, error } = await publicSupabase
      .from("accounts")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) return { ok: false, error: message(error) };
    if (!data || data.length === 0)
      return {
        ok: false,
        error:
          "O Supabase não removeu o registo — corre o schema.sql no SQL Editor e tenta de novo.",
      };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function saveNote(row: NoteRow): Promise<DbResult> {
  try {
    const { error } = await supabase.from("notes").upsert(row, { onConflict: "id" });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function removeNote(id: string): Promise<DbResult> {
  try {
    const { data, error } = await supabase.from("notes").delete().eq("id", id).select("id");
    if (error) return { ok: false, error: message(error) };
    if (!data || data.length === 0)
      return {
        ok: false,
        error:
          "O Supabase não removeu o registo — corre o schema.sql no SQL Editor e tenta de novo.",
      };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function createOrder(input: CreateOrderInput): Promise<DbResult> {
  try {
    const { error } = await supabase.from("orders").insert({
      user_id: input.userId,
      ref: input.ref,
      kind: input.kind,
      item_id: input.item.id,
      item_name: input.item.name,
      item_image: input.item.image ?? null,
      item_subtitle: input.item.subtitle ?? null,
      title: input.item.name,
      qty: input.qty,
      unit_price: input.unitPrice,
      freight: input.freight,
      amount: input.amount,
      status: input.kind === "produto" ? "concluido" : "pendente",
      buyer_name: input.buyerName,
      buyer_email: input.buyerEmail,
      buyer_phone: input.buyerPhone,
      country: "Moçambique",
      province: input.province || null,
      district: input.district || null,
      neighbourhood: input.neighbourhood || null,
      game_id: input.gameId || null,
      zone_id: input.zoneId || null,
      payment_method: input.paymentMethod,
      proof_message: input.proofMessage || null,
      proof_file_name: input.proofFileName || null,
      proof_image_url: input.proofImageUrl || null,
      note: input.note || null,
    });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

/** Marca uma conta como vendida — fica listada, mas deixa de poder ser comprada. */
export async function markAccountSold(id: string): Promise<DbResult> {
  try {
    const { error } = await supabase
      .from("accounts")
      .update({ status: "vendida", updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function updateOrder(id: string, patch: Partial<AdminOrder>): Promise<DbResult> {
  try {
    const { error } = await supabase.from("orders").update(patch).eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function uploadProof(file: File, ref: string): Promise<string | null> {
  try {
    const image = await compressImage(file, { maxEdge: 1600, quality: 0.8 });
    const extension = image.name.split(".").pop() ?? "jpg";
    const path = `${ref}-${Date.now()}.${extension}`;
    const { error } = await supabase.storage
      .from("proofs")
      .upload(path, image, { upsert: true, contentType: image.type || "image/jpeg" });
    if (error) return null;
    const {
      data: { publicUrl },
    } = supabase.storage.from("proofs").getPublicUrl(path);
    return publicUrl;
  } catch {
    return null;
  }
}

export async function touchPresence(userId: string): Promise<void> {
  try {
    await supabase
      .from("profiles")
      .update({ last_seen: new Date().toISOString() })
      .eq("id", userId);
  } catch {
    return;
  }
}

export function isOnline(lastSeen: string | null | undefined, limitSeconds = 90): boolean {
  if (!lastSeen) return false;
  const time = Date.parse(lastSeen);
  if (Number.isNaN(time)) return false;
  return Date.now() - time <= limitSeconds * 1000;
}

/* ---------------------------------------------------------------- avaliações */

export type ProductReviewRow = {
  id: string;
  product_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export async function fetchProductReviews(productId: string): Promise<ProductReviewRow[] | null> {
  try {
    const { data, error } = await publicSupabase
      .from("product_reviews")
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    if (error) return null;
    return (data ?? []) as ProductReviewRow[];
  } catch {
    return null;
  }
}

export type SaveProductReviewInput = {
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment?: string | undefined;
};

export async function saveProductReview(input: SaveProductReviewInput): Promise<DbResult> {
  try {
    const { error } = await supabase.from("product_reviews").upsert(
      {
        product_id: input.productId,
        user_id: input.userId,
        user_name: input.userName,
        rating: input.rating,
        comment: input.comment?.trim() ? input.comment.trim() : null,
      },
      { onConflict: "product_id,user_id" },
    );
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

/* --------------------------------------------------------------- negociações */

export type NegotiationRow = {
  id: string;
  account_id: string | null;
  account_name: string;
  offer_amount: number;
  whatsapp: string;
  user_id: string | null;
  status: string;
  created_at: string;
};

export const fetchNegotiations = () =>
  selectAll<NegotiationRow>("negotiations", { column: "created_at", ascending: false });

export type CreateNegotiationInput = {
  accountId?: string | undefined;
  accountName: string;
  offerAmount: number;
  whatsapp: string;
  userId?: string | null;
};

export async function createNegotiation(input: CreateNegotiationInput): Promise<DbResult> {
  try {
    const { error } = await publicSupabase.from("negotiations").insert({
      account_id: input.accountId ?? null,
      account_name: input.accountName,
      offer_amount: input.offerAmount,
      whatsapp: input.whatsapp,
      user_id: input.userId ?? null,
    });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function updateNegotiation(id: string, status: string): Promise<DbResult> {
  try {
    const { error } = await supabase.from("negotiations").update({ status }).eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

/* ------------------------------------------------------------------ *
 * Curtidas (corações) em produtos e contas ACC
 * ------------------------------------------------------------------ */

export type LikeTarget = "produto" | "acc";
export type LikeRow = { target_type: LikeTarget; target_id: string; user_id: string };

export const fetchLikeRows = async (): Promise<LikeRow[]> => {
  try {
    const { data, error } = await publicSupabase
      .from("likes")
      .select("target_type, target_id, user_id");
    if (error) return [];
    return (data ?? []) as LikeRow[];
  } catch {
    return [];
  }
};

export async function insertLike(
  targetType: LikeTarget,
  targetId: string,
  userId: string,
): Promise<DbResult> {
  try {
    const { error } = await supabase
      .from("likes")
      .insert({ target_type: targetType, target_id: targetId, user_id: userId });
    // 23505 = já curtiu antes (clique repetido) — não é erro.
    if (error && error.code !== "23505") return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function deleteLike(
  targetType: LikeTarget,
  targetId: string,
  userId: string,
): Promise<DbResult> {
  try {
    const { error } = await supabase
      .from("likes")
      .delete()
      .match({ target_type: targetType, target_id: targetId, user_id: userId });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

/* ------------------------------------------------------------------ *
 * Perfis de suporte às avaliações (foto + iniciais)
 * ------------------------------------------------------------------ */

export type ProfileBrief = { id: string; full_name: string | null; avatar_url: string | null };

export const fetchProfilesByIds = async (ids: string[]): Promise<ProfileBrief[]> => {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return [];
  try {
    const { data, error } = await publicSupabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", unique);
    if (error) return [];
    return (data ?? []) as ProfileBrief[];
  } catch {
    return [];
  }
};

/* ------------------------------------------------------------------ *
 * Contactos e horário do rodapé (editáveis pelo admin)
 * ------------------------------------------------------------------ */

export const fetchSiteSettings = async (): Promise<Record<string, string>> => {
  try {
    const { data, error } = await publicSupabase.from("site_settings").select("key, value");
    if (error) return {};
    const out: Record<string, string> = {};
    for (const row of (data ?? []) as { key: string; value: string }[]) out[row.key] = row.value;
    return out;
  } catch {
    return {};
  }
};

export async function saveSiteSettings(values: Record<string, string>): Promise<DbResult> {
  try {
    const rows = Object.entries(values).map(([key, value]) => ({
      key,
      value,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

/* ------------------------------------------------------------------ *
 * Mensagens falsas do grupo (perfis fictícios criados pelo admin)
 * ------------------------------------------------------------------ */

export type FakeProfileRow = {
  id: string;
  name: string;
  role: string;
  created_at: string;
};

export const fetchFakeProfiles = async (): Promise<FakeProfileRow[]> => {
  try {
    const { data, error } = await supabase
      .from("fake_profiles")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) return [];
    return (data ?? []) as FakeProfileRow[];
  } catch {
    return [];
  }
};

export async function createFakeProfile(
  name: string,
  role: string,
): Promise<DbResult & { id?: string }> {
  try {
    const { data, error } = await supabase
      .from("fake_profiles")
      .insert({ name, role })
      .select("id")
      .single();
    if (error) return { ok: false, error: message(error) };
    return { ok: true, id: data.id as string };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function deleteFakeProfile(id: string): Promise<DbResult> {
  try {
    const { error } = await supabase.from("fake_profiles").delete().eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export type FakeMessageRow = {
  id: string;
  author_id: string | null;
  author_name: string | null;
  author_role: string | null;
  body: string;
  created_at: string;
};

export const fetchFakeChatMessages = async (): Promise<FakeMessageRow[]> => {
  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, author_id, author_name, author_role, body, created_at")
      .eq("fake", true)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return [];
    return (data ?? []) as FakeMessageRow[];
  } catch {
    return [];
  }
};

export async function publishFakeMessage(
  profile: { id: string; name: string; role: string },
  body: string,
): Promise<DbResult> {
  try {
    const { error } = await supabase.from("chat_messages").insert({
      author_id: profile.id,
      author_name: profile.name,
      author_role: profile.role,
      body,
      fake: true,
    });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function deleteChatMessage(id: string): Promise<DbResult> {
  try {
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export type GroupMessageRow = {
  id: string;
  author_id: string | null;
  author_name: string | null;
  author_role: string | null;
  body: string;
  created_at: string;
  updated_at: string;
  fake: boolean;
  restricted: boolean;
};

/** Últimas mensagens do grupo (reais e falsas) para o painel de moderação. */
export const fetchGroupMessages = async (limit = 100): Promise<GroupMessageRow[]> => {
  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select(
        "id, author_id, author_name, author_role, body, created_at, updated_at, fake, restricted",
      )
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return [];
    return (data ?? []) as GroupMessageRow[];
  } catch {
    return [];
  }
};

export async function updateChatMessageBody(id: string, body: string): Promise<DbResult> {
  try {
    const { error } = await supabase.from("chat_messages").update({ body }).eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function setChatMessageRestricted(id: string, restricted: boolean): Promise<DbResult> {
  try {
    const { error } = await supabase.from("chat_messages").update({ restricted }).eq("id", id);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}
