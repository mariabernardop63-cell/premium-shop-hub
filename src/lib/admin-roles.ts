/**
 * Tipos, normalização de telefone e matriz de permissões do painel admin.
 * Partilhado entre servidor, cliente e testes unitários (sem dependências Node).
 */

export type AdminRole = "geral" | "ajustes";

export type AdminTab =
  | "dashboard"
  | "users"
  | "orders"
  | "negocios"
  | "sales"
  | "accounts"
  | "payments"
  | "messages"
  | "grupo"
  | "moderar"
  | "site"
  | "notes"
  | "team";

export type AdminSessionUser = {
  id: string;
  name: string;
  phoneMasked: string;
  role: AdminRole;
  source: "env" | "store";
};

export type AdminOperatorView = {
  id: string;
  name: string;
  phoneMasked: string;
  role: AdminRole;
  source: "env" | "store";
  active: boolean;
  createdAt?: string | undefined;
};

export type AdminEnvStatus = {
  envAdminsCount: number;
  storeAdminsCount: number;
  totalAdminsCount: number;
  needsBootstrap: boolean;
  hasSlot1: boolean;
  hasSlot2: boolean;
  hasSlot3: boolean;
};

export const ROLE_LABEL: Record<AdminRole, string> = {
  geral: "Admin Geral",
  ajustes: "Operador · Ajustes",
};

export const ROLE_DESCRIPTION: Record<AdminRole, string> = {
  geral: "Controlo total: alterações, equipa, ACC, pagamentos, site e notas.",
  ajustes: "Apenas ajustes operacionais: estados de pedidos, negociações, suporte e moderação.",
};

const ADJUSTER_TABS: ReadonlySet<AdminTab> = new Set<AdminTab>([
  "dashboard",
  "users",
  "orders",
  "negocios",
  "sales",
  "messages",
  "moderar",
]);

export function canRoleAccessTab(role: AdminRole, tab: AdminTab): boolean {
  if (role === "geral") return true;
  return ADJUSTER_TABS.has(tab);
}

export function canRoleAlterContent(role: AdminRole): boolean {
  return role === "geral";
}

/**
 * Normaliza números moçambicanos (ex.: "84 123 4567", "0841234567", "+258 84 123 4567")
 * para o formato canónico "258XXXXXXXXX". Outros formatos válidos mantêm os dígitos.
 */
export function normalizeAdminPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) {
    return normalizeAdminPhone(digits.slice(2));
  }
  if (digits.length === 9 && digits.startsWith("8")) {
    return `258${digits}`;
  }
  if (digits.length === 10 && digits.startsWith("08")) {
    return `258${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("2588")) {
    return digits;
  }
  return digits;
}

export function extractLocalAdminPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("258") && digits.length > 9) {
    return digits.slice(3, 12);
  }
  if (digits.startsWith("08") && digits.length > 9) {
    return digits.slice(1, 10);
  }
  return digits.slice(0, 9);
}

export function formatAdminPhoneInput(raw: string): string {
  const local = extractLocalAdminPhone(raw);
  if (local.length <= 2) return local;
  if (local.length <= 5) return `${local.slice(0, 2)} ${local.slice(2)}`;
  return `${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 9)}`;
}

export function maskAdminPhone(canonical: string): string {
  const digits = normalizeAdminPhone(canonical);
  if (!digits) return "—";
  if (digits.length === 12 && digits.startsWith("258")) {
    const local = digits.slice(3);
    return `+258 ${local.slice(0, 2)} ••• ${local.slice(-4)}`;
  }
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 2)}•••${digits.slice(-3)}`;
}

export type ParsedEnvAdmin = {
  id: string;
  name: string;
  phone: string;
  key: string;
  role: AdminRole;
};

/**
 * Faz parsing de ADMIN_USERS em JSON array ou linhas "telefone|chave|role|nome".
 */
export function parseAdminUsersEnv(raw: string): ParsedEnvAdmin[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!Array.isArray(parsed)) return [];
      const out: ParsedEnvAdmin[] = [];
      parsed.forEach((entry, index) => {
        if (!entry || typeof entry !== "object") return;
        const record = entry as Record<string, unknown>;
        const phone = normalizeAdminPhone(String(record["phone"] ?? ""));
        const key = String(record["key"] ?? record["code"] ?? "").trim();
        if (phone.length < 8 || key.length < 4) return;
        const rawRole = String(record["role"] ?? "")
          .trim()
          .toLowerCase();
        const role: AdminRole =
          rawRole === "geral" || (index === 0 && !rawRole) ? "geral" : "ajustes";
        const name =
          String(record["name"] ?? "").trim() ||
          (role === "geral" ? "Admin Geral" : `Operador ${index + 1}`);
        out.push({
          id: `env-list-${index + 1}`,
          name,
          phone,
          key,
          role,
        });
      });
      return out;
    } catch {
      return [];
    }
  }

  const lines = trimmed
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const out: ParsedEnvAdmin[] = [];
  lines.forEach((line, index) => {
    const [rawPhone = "", rawKey = "", rawRole = "", rawName = ""] = line
      .split("|")
      .map((part) => part.trim());
    const phone = normalizeAdminPhone(rawPhone);
    if (phone.length < 8 || rawKey.length < 4) return;
    const roleNorm = rawRole.toLowerCase();
    const role: AdminRole =
      roleNorm === "geral" || (index === 0 && !roleNorm) ? "geral" : "ajustes";
    const name = rawName || (role === "geral" ? "Admin Geral" : `Operador ${index + 1}`);
    out.push({
      id: `env-list-${index + 1}`,
      name,
      phone,
      key: rawKey,
      role,
    });
  });
  return out;
}
