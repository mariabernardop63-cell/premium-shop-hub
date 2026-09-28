/**
 * O que cada jogo exige para a recarga chegar à conta certa.
 *
 * Pesquisado nos centros oficiais/revendedores: a maioria só precisa do ID
 * numérico do jogador, mas há excepções — Mobile Legends pede também o Zone ID
 * (servidor), Clash Royale pede a Player Tag com `#` e os gift cards não pedem
 * nada porque o código é entregue ao cliente.
 */

export type GameIdField = {
  label: string;
  placeholder: string;
  hint: string;
  /** Segundo campo obrigatório (só Mobile Legends, que depende do servidor). */
  second?: { label: string; placeholder: string; hint: string };
  /** Formato sugerido ao utilizador, se ajudar (ex.: tag do Clash Royale). */
  prefix?: string;
};

export type GameIdRequirement = GameIdField | null;

export const GAME_ID_FIELDS: Record<string, GameIdRequirement> = {
  "free-fire": {
    label: "ID do jogador (UID)",
    placeholder: "1234567890",
    hint: "No Free Fire, toca no avatar no canto superior esquerdo. O UID aparece por baixo do nome — usa só os números, o nickname não serve para entregar.",
  },
  pubg: {
    label: "Player ID",
    placeholder: "51234567890",
    hint: "Abre o teu perfil no PUBG Mobile. O Player ID fica por baixo do nome, ao lado do nível.",
  },
  "mobile-legends": {
    label: "User ID",
    placeholder: "12345678",
    hint: "No perfil de Mobile Legends o User ID aparece no topo. É obrigatório indicar também o Zone ID, que vem entre parênteses a seguir ao User ID.",
    second: {
      label: "Zone ID (servidor)",
      placeholder: "901",
      hint: "O número entre parênteses no perfil. Sem ele a recarga entra no servidor errado.",
    },
  },
  roblox: null,
  efootball: {
    label: "Konami ID (conta eFootball)",
    placeholder: "ex.: 1234567890",
    hint: "As eFootball Coins ficam ligadas à conta Konami. Indica o ID que usas para entrar no jogo.",
  },
  "call-of-duty": {
    label: "UID (Open ID)",
    placeholder: "123456789012345678",
    hint: "Em Call of Duty: Mobile, abre Definições (engrenagem) → Básico. O UID (Open ID) aparece no fim da lista.",
  },
  "clash-royale": {
    label: "Player Tag",
    placeholder: "#ABC12XY",
    prefix: "#",
    hint: "No separador Batalha, toca no nome por baixo da banner. A Player Tag aparece aí e começa sempre por #.",
  },
  "fc-27": {
    label: "Gamertag / conta EA",
    placeholder: "ex.: AlphaGamerMZ",
    hint: "As FC Points ficam na plataforma onde jogas (PSN, Xbox ou PC/EA). Indica o gamertag ou o email da conta.",
  },
};

/** Gift cards não pedem ID de jogo: o código é entregue ao próprio cliente. */
export function gameIdField(gameId: string): GameIdRequirement {
  return GAME_ID_FIELDS[gameId] ?? null;
}

export function isGiftCard(group: string): boolean {
  return group === "Gift cards";
}
