import assert from "node:assert/strict";
import test from "node:test";
import { authenticateAdminKey, scryptHashKey, verifyScryptKey } from "./admin-credentials";
import {
  canRoleAccessTab,
  canRoleAlterContent,
  formatAdminPhoneInput,
  maskAdminPhone,
  normalizeAdminPhone,
  parseAdminUsersEnv,
} from "./admin-roles";

test("normalizeAdminPhone converts Mozambican formats to 258XXXXXXXXX", () => {
  assert.equal(normalizeAdminPhone("84 123 4567"), "258841234567");
  assert.equal(normalizeAdminPhone("+258 86 678 9512"), "258866789512");
  assert.equal(normalizeAdminPhone("0859876543"), "258859876543");
  assert.equal(normalizeAdminPhone("00258821112233"), "258821112233");
});

test("formatAdminPhoneInput and maskAdminPhone format and redact safely", () => {
  assert.equal(formatAdminPhoneInput("258841234567"), "84 123 4567");
  assert.equal(maskAdminPhone("258841234567"), "+258 84 ••• 4567");
  assert.equal(maskAdminPhone(""), "—");
});

test("parseAdminUsersEnv supports 3+ multi-user JSON and line formats", () => {
  const jsonAdmins = parseAdminUsersEnv(
    JSON.stringify([
      { phone: "841111111", key: "alpha-master-key", role: "geral", name: "Diretor" },
      { phone: "862222222", key: "op-key-002", role: "ajustes", name: "Operador A" },
      { phone: "823333333", key: "op-key-003", role: "ajustes", name: "Operador B" },
    ]),
  );
  assert.equal(jsonAdmins.length, 3);
  assert.equal(jsonAdmins[0]?.role, "geral");
  assert.equal(jsonAdmins[1]?.role, "ajustes");
  assert.equal(jsonAdmins[2]?.phone, "258823333333");

  const lineAdmins = parseAdminUsersEnv(
    "841111111|chave-geral|geral|Chefe\n852222222|chave-op2|ajustes|Turno Manhã\n873333333|chave-op3|ajustes|Turno Tarde",
  );
  assert.equal(lineAdmins.length, 3);
  assert.equal(lineAdmins[0]?.name, "Chefe");
  assert.equal(lineAdmins[1]?.role, "ajustes");
  assert.equal(lineAdmins[2]?.role, "ajustes");
});

test("RBAC matrix permits full access to geral and strictly operational adjustments to ajustes", () => {
  assert.equal(canRoleAlterContent("geral"), true);
  assert.equal(canRoleAlterContent("ajustes"), false);

  assert.equal(canRoleAccessTab("geral", "team"), true);
  assert.equal(canRoleAccessTab("geral", "accounts"), true);
  assert.equal(canRoleAccessTab("geral", "payments"), true);
  assert.equal(canRoleAccessTab("geral", "site"), true);
  assert.equal(canRoleAccessTab("geral", "notes"), true);
  assert.equal(canRoleAccessTab("geral", "grupo"), true);

  assert.equal(canRoleAccessTab("ajustes", "dashboard"), true);
  assert.equal(canRoleAccessTab("ajustes", "users"), true);
  assert.equal(canRoleAccessTab("ajustes", "orders"), true);
  assert.equal(canRoleAccessTab("ajustes", "negocios"), true);
  assert.equal(canRoleAccessTab("ajustes", "sales"), true);
  assert.equal(canRoleAccessTab("ajustes", "messages"), true);
  assert.equal(canRoleAccessTab("ajustes", "moderar"), true);

  assert.equal(canRoleAccessTab("ajustes", "accounts"), false);
  assert.equal(canRoleAccessTab("ajustes", "payments"), false);
  assert.equal(canRoleAccessTab("ajustes", "site"), false);
  assert.equal(canRoleAccessTab("ajustes", "notes"), false);
  assert.equal(canRoleAccessTab("ajustes", "team"), false);
  assert.equal(canRoleAccessTab("ajustes", "grupo"), false);
});

test("scryptHashKey and verifyScryptKey verify matching keys and reject wrong ones", () => {
  const hash = scryptHashKey("chave-secreta-2026");
  assert.equal(hash.startsWith("s1:"), true);
  assert.equal(verifyScryptKey("chave-secreta-2026", hash), true);
  assert.equal(verifyScryptKey("chave-errada", hash), false);
});

test("single-key auth accepts default keys before envs exist and disables them once any env key is set", async () => {
  const envKeys = [
    "ADMIN_GENERAL_KEY",
    "ADMIN_VIEWER_KEY",
    "ADMIN_PASSWORD",
    "ADMIN_USERS",
    "ADMIN_1_KEY",
    "ADMIN_2_KEY",
    "ADMIN_3_KEY",
  ];
  const prev = new Map<string, string | undefined>();
  for (const name of envKeys) {
    prev.set(name, process.env[name]);
    delete process.env[name];
  }

  try {
    const defaultGeneral = await authenticateAdminKey("123123");
    assert.ok(defaultGeneral);
    assert.equal(defaultGeneral.role, "geral");

    const defaultViewer = await authenticateAdminKey("IPQ123THIAGO");
    assert.ok(defaultViewer);
    assert.equal(defaultViewer.role, "ajustes");

    assert.equal(await authenticateAdminKey("errada"), null);

    // Configurar qualquer env na Vercel desactiva de imediato as chaves no código
    process.env.ADMIN_GENERAL_KEY = "prod-geral-secret";
    process.env.ADMIN_VIEWER_KEY = "prod-viewer-secret";

    assert.equal(await authenticateAdminKey("123123"), null);
    assert.equal(await authenticateAdminKey("IPQ123THIAGO"), null);

    const envGeneral = await authenticateAdminKey("prod-geral-secret");
    assert.ok(envGeneral);
    assert.equal(envGeneral.role, "geral");

    const envViewer = await authenticateAdminKey("prod-viewer-secret");
    assert.ok(envViewer);
    assert.equal(envViewer.role, "ajustes");
  } finally {
    for (const [name, value] of prev.entries()) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
