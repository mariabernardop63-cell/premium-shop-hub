import crypto from "node:crypto";
import {
  maskAdminPhone,
  normalizeAdminPhone,
  parseAdminUsersEnv,
  type AdminEnvStatus,
  type AdminOperatorView,
  type AdminRole,
} from "@/lib/admin-roles";
import { getSupabaseAdmin } from "@/lib/supabase-admin.server";

/**
 * Credenciais multi-utilizador do painel admin — EXCLUSIVO do servidor.
 *
 * Modelo de 2 chaves:
 *   1. Número de telefone
 *   2. Chave / código de autenticação
 *
 * Suporta 3+ utilizadores simultâneos via:
 *   - Variáveis de ambiente (`ADMIN_1_PHONE`+`ADMIN_1_KEY`, `ADMIN_2_...`, `ADMIN_3_...`, etc., ou `ADMIN_USERS`)
 *   - Repositório privado no servidor (bucket privado `ag-admin-private`, nunca tabelas públicas com RLS)
 *
 * Nenhuma palavra-passe ou chave em texto claro é guardada no código fonte.
 */

const PRIVATE_BUCKET = "ag-admin-private";
const OPERATORS_PATH = "operators.json";
const MAX_ENV_SLOTS = 20;

export type StoredOperatorRecord = {
  id: string;
  name: string;
  phone: string;
  keyHash: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
};

type EnvAdminRecord = {
  id: string;
  name: string;
  phone: string;
  key: string;
  role: AdminRole;
  slot?: number | undefined;
};

const globalKey = "__agAdminPrivateOperators";
type GlobalStore = typeof globalThis & { [globalKey]?: StoredOperatorRecord[] };

const readMemoryStore = (): StoredOperatorRecord[] => {
  const store = (globalThis as GlobalStore)[globalKey];
  return Array.isArray(store) ? store : [];
};

const writeMemoryStore = (records: StoredOperatorRecord[]): void => {
  (globalThis as GlobalStore)[globalKey] = records;
};

const env = (name: string): string => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

const fallbackNotesSeed = crypto.randomBytes(32).toString("hex");

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Gera hash scrypt com sal aleatório por utilizador (`s1:<saltHex>:<hashHex>`). */
export function scryptHashKey(rawKey: string): string {
  const normalized = rawKey.trim();
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return `s1:${salt}:${derived}`;
}

/** Verifica chave em tempo constante contra hash `s1:<salt>:<hash>`. */
export function verifyScryptKey(rawKey: string, storedHash: string): boolean {
  const normalized = rawKey.trim();
  if (!normalized || !storedHash.startsWith("s1:")) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const salt = parts[1] ?? "";
  const expectedHex = parts[2] ?? "";
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(normalized, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function loadEnvAdmins(): EnvAdminRecord[] {
  const list: EnvAdminRecord[] = [];
  const seenPhones = new Set<string>();

  for (let slot = 1; slot <= MAX_ENV_SLOTS; slot += 1) {
    const phone = normalizeAdminPhone(env(`ADMIN_${slot}_PHONE`));
    const key = env(`ADMIN_${slot}_KEY`);
    if (phone.length < 8 || key.length < 4) continue;
    const rawRole = env(`ADMIN_${slot}_ROLE`).toLowerCase();
    const role: AdminRole =
      rawRole === "geral"
        ? "geral"
        : rawRole === "ajustes"
          ? "ajustes"
          : slot === 1
            ? "geral"
            : "ajustes";
    const name =
      env(`ADMIN_${slot}_NAME`) || (role === "geral" ? "Admin Geral" : `Operador ${slot - 1}`);
    seenPhones.add(phone);
    list.push({
      id: `env-${slot}`,
      name,
      phone,
      key,
      role,
      slot,
    });
  }

  for (const item of parseAdminUsersEnv(env("ADMIN_USERS"))) {
    if (seenPhones.has(item.phone)) continue;
    seenPhones.add(item.phone);
    list.push(item);
  }

  return list;
}

let bucketReady = false;

async function ensurePrivateBucket(): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return false;
  if (bucketReady) return true;
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = Array.isArray(buckets) && buckets.some((b) => b.name === PRIVATE_BUCKET);
  if (!exists) {
    const { error } = await supabase.storage.createBucket(PRIVATE_BUCKET, {
      public: false,
      fileSizeLimit: 262_144,
    });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      return false;
    }
  }
  bucketReady = true;
  return true;
}

export async function readStoredOperators(): Promise<StoredOperatorRecord[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return readMemoryStore();
  try {
    const ok = await ensurePrivateBucket();
    if (!ok) return readMemoryStore();
    const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).download(OPERATORS_PATH);
    if (error || !data) return readMemoryStore();
    const text = await data.text();
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(
      (entry): entry is StoredOperatorRecord =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as StoredOperatorRecord).id === "string" &&
        typeof (entry as StoredOperatorRecord).phone === "string" &&
        typeof (entry as StoredOperatorRecord).keyHash === "string",
    );
    writeMemoryStore(cleaned);
    return cleaned;
  } catch {
    return readMemoryStore();
  }
}

export async function writeStoredOperators(
  records: StoredOperatorRecord[],
): Promise<{ ok: boolean; error?: string | undefined }> {
  writeMemoryStore(records);
  const supabase = getSupabaseAdmin();
  if (!supabase) return { ok: true };
  try {
    const ok = await ensurePrivateBucket();
    if (!ok) return { ok: false, error: "Não foi possível preparar o cofre privado do servidor." };
    const payload = Buffer.from(JSON.stringify(records, null, 2), "utf8");
    const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(OPERATORS_PATH, payload, {
      contentType: "application/json",
      upsert: true,
    });
    if (error) {
      return { ok: false, error: "Falha ao guardar os acessos no servidor." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Erro ao persistir acessos no servidor." };
  }
}

export async function getAdminBootstrapStatus(): Promise<AdminEnvStatus> {
  const envAdmins = loadEnvAdmins();
  const stored = (await readStoredOperators()).filter((op) => op.active);
  const totalAdminsCount = envAdmins.length + stored.length;
  return {
    envAdminsCount: envAdmins.length,
    storeAdminsCount: stored.length,
    totalAdminsCount,
    needsBootstrap: totalAdminsCount === 0,
    hasSlot1: totalAdminsCount >= 1,
    hasSlot2: totalAdminsCount >= 2,
    hasSlot3: totalAdminsCount >= 3,
  };
}

export type MatchedAdmin = {
  id: string;
  name: string;
  phone: string;
  phoneMasked: string;
  role: AdminRole;
  source: "env" | "store";
};

export async function authenticateAdminPair(
  rawPhone: string,
  rawKey: string,
): Promise<MatchedAdmin | null> {
  const phone = normalizeAdminPhone(rawPhone);
  const key = rawKey.trim();
  if (phone.length < 8 || key.length < 4) return null;

  const envAdmins = loadEnvAdmins();
  const stored = (await readStoredOperators()).filter((op) => op.active);

  // Avalia primeiro os acessos em variáveis de ambiente
  for (const record of envAdmins) {
    if (safeEqualStrings(phone, record.phone) && safeEqualStrings(key, record.key)) {
      return {
        id: record.id,
        name: record.name,
        phone: record.phone,
        phoneMasked: maskAdminPhone(record.phone),
        role: record.role,
        source: "env",
      };
    }
  }

  // Avalia os operadores guardados no cofre privado
  for (const record of stored) {
    if (safeEqualStrings(phone, record.phone) && verifyScryptKey(key, record.keyHash)) {
      return {
        id: record.id,
        name: record.name,
        phone: record.phone,
        phoneMasked: maskAdminPhone(record.phone),
        role: record.role,
        source: "store",
      };
    }
  }

  return null;
}

export async function claimFirstGeneralAdmin(input: {
  name: string;
  phone: string;
  key: string;
}): Promise<{ ok: boolean; admin?: MatchedAdmin | undefined; error?: string | undefined }> {
  const status = await getAdminBootstrapStatus();
  if (!status.needsBootstrap) {
    return {
      ok: false,
      error: "O Admin Geral já está configurado. Usa o acesso em duas chaves para entrar.",
    };
  }
  const phone = normalizeAdminPhone(input.phone);
  const key = input.key.trim();
  const name = input.name.trim() || "Admin Geral";
  if (phone.length < 8) {
    return { ok: false, error: "Introduz um número de telefone válido (mínimo 9 dígitos)." };
  }
  if (key.length < 6) {
    return {
      ok: false,
      error: "A chave de autenticação do Admin Geral deve ter pelo menos 6 caracteres.",
    };
  }

  const record: StoredOperatorRecord = {
    id: `op-${crypto.randomUUID().slice(0, 8)}`,
    name,
    phone,
    keyHash: scryptHashKey(key),
    role: "geral",
    active: true,
    createdAt: new Date().toISOString(),
  };

  const saved = await writeStoredOperators([record]);
  if (!saved.ok) return { ok: false, error: saved.error };

  return {
    ok: true,
    admin: {
      id: record.id,
      name: record.name,
      phone: record.phone,
      phoneMasked: maskAdminPhone(record.phone),
      role: record.role,
      source: "store",
    },
  };
}

export async function listAllAdminOperators(): Promise<AdminOperatorView[]> {
  const envAdmins = loadEnvAdmins().map<AdminOperatorView>((item) => ({
    id: item.id,
    name: item.name,
    phoneMasked: maskAdminPhone(item.phone),
    role: item.role,
    source: "env",
    active: true,
  }));

  const stored = (await readStoredOperators()).map<AdminOperatorView>((item) => ({
    id: item.id,
    name: item.name,
    phoneMasked: maskAdminPhone(item.phone),
    role: item.role,
    source: "store",
    active: item.active,
    createdAt: item.createdAt,
  }));

  return [...envAdmins, ...stored];
}

export async function saveStoredOperator(input: {
  id?: string | undefined;
  name: string;
  phone: string;
  key?: string | undefined;
  role: AdminRole;
  active?: boolean | undefined;
}): Promise<{ ok: boolean; error?: string | undefined }> {
  const phone = normalizeAdminPhone(input.phone);
  const name = input.name.trim();
  const key = (input.key ?? "").trim();
  const role: AdminRole = input.role === "geral" ? "geral" : "ajustes";

  if (!name) return { ok: false, error: "Indica o nome do utilizador." };
  if (phone.length < 8) {
    return { ok: false, error: "Introduz um número de telefone válido." };
  }

  const envAdmins = loadEnvAdmins();
  if (envAdmins.some((item) => item.phone === phone)) {
    return { ok: false, error: "Este número já está definido nas variáveis do servidor." };
  }

  const current = await readStoredOperators();
  const existing = input.id ? current.find((op) => op.id === input.id) : undefined;

  if (!existing && key.length < 4) {
    return {
      ok: false,
      error: "Define uma chave de autenticação com pelo menos 4 caracteres.",
    };
  }
  if (existing && key && key.length < 4) {
    return {
      ok: false,
      error: "A nova chave de autenticação deve ter pelo menos 4 caracteres.",
    };
  }

  if (current.some((op) => op.phone === phone && op.id !== existing?.id)) {
    return { ok: false, error: "Já existe outro acesso com este número de telefone." };
  }

  // Impede desactivar/rebaixar o único Admin Geral activo
  if (existing && existing.role === "geral" && (role !== "geral" || input.active === false)) {
    const otherGeralCount =
      envAdmins.filter((item) => item.role === "geral").length +
      current.filter((op) => op.id !== existing.id && op.active && op.role === "geral").length;
    if (otherGeralCount === 0) {
      return {
        ok: false,
        error: "É obrigatório manter pelo menos um Admin Geral activo.",
      };
    }
  }

  const nextRecord: StoredOperatorRecord = existing
    ? {
        ...existing,
        name,
        phone,
        role,
        active: input.active ?? existing.active,
        keyHash: key ? scryptHashKey(key) : existing.keyHash,
      }
    : {
        id: `op-${crypto.randomUUID().slice(0, 8)}`,
        name,
        phone,
        keyHash: scryptHashKey(key),
        role,
        active: input.active ?? true,
        createdAt: new Date().toISOString(),
      };

  const nextList = existing
    ? current.map((op) => (op.id === existing.id ? nextRecord : op))
    : [...current, nextRecord];

  return writeStoredOperators(nextList);
}

export async function removeStoredOperator(
  id: string,
): Promise<{ ok: boolean; error?: string | undefined }> {
  const current = await readStoredOperators();
  const target = current.find((op) => op.id === id);
  if (!target) return { ok: false, error: "Acesso não encontrado." };

  const envAdmins = loadEnvAdmins();
  if (target.role === "geral") {
    const remainingGeral =
      envAdmins.filter((item) => item.role === "geral").length +
      current.filter((op) => op.id !== id && op.active && op.role === "geral").length;
    if (remainingGeral === 0) {
      return {
        ok: false,
        error: "Não podes remover o único Admin Geral activo.",
      };
    }
  }

  return writeStoredOperators(current.filter((op) => op.id !== id));
}

/**
 * Chave de cifra das notas (AES-256-GCM) — só entregue ao Admin Geral após sessão válida.
 */
export function notesKeyHex(): string {
  const seed =
    env("ADMIN_NOTES_KEY") ||
    env("ADMIN_1_KEY") ||
    env("ADMIN_PASSWORD") ||
    env("SUPABASE_SECRET_KEY") ||
    env("SESSION_SECRET") ||
    fallbackNotesSeed;
  return crypto.createHash("sha256").update(`${seed}:alphagamer.admin.notes.v2`).digest("hex");
}
