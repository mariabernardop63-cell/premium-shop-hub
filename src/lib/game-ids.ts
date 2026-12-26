/**
 * O que cada jogo exige para a recarga chegar à conta certa.
 *
 * Pesquisado nos centros oficiais/revendedores: Free Fire (África e Brasil) e
 * PUBG Mobile só precisam do ID numérico do jogador, mas há excepções — os
 * gift cards não pedem nada porque o código é entregue ao cliente.
 */

export type GameIdField = {
  label: string;
  placeholder: string;
  hint: string;
  /** Segundo campo obrigatório (quando um jogo depende do servidor). */
  second?: { label: string; placeholder: string; hint: string };
  /** Formato sugerido ao utilizador, se ajudar (ex.: tag com `#`). */
  prefix?: string;
};

export type GameIdRequirement = GameIdField | null;

export const GAME_ID_FIELDS: Record<string, GameIdRequirement> = {
  "free-fire": {
    label: "ID do jogador (UID)",
    placeholder: "1234567890",
    hint: "No Free Fire, toca no avatar no canto superior esquerdo. O UID aparece por baixo do nome — usa só os números, o nickname não serve para entregar.",
  },
  "free-fire-br": {
    label: "ID do jogador (UID)",
    placeholder: "1234567890",
    hint: "No Free Fire, toca no avatar no canto superior esquerdo. O UID aparece por baixo do nome — usa só os números, o nickname não serve para entregar.",
  },
  pubg: {
    label: "Player ID",
    placeholder: "51234567890",
    hint: "Abre o teu perfil no PUBG Mobile. O Player ID fica por baixo do nome, ao lado do nível.",
  },
  efootball: {
    label: "ID do jogador (Player ID)",
    placeholder: "1234567890",
    hint: "No eFootball IOS, toca no teu perfil: o Player ID aparece por baixo do nome. Usa só os números para as Coins irem para a conta certa.",
  },
  codm: {
    label: "UID do jogador (Call of Duty Mobile)",
    placeholder: "6742981034567890123",
    hint: "Abre Call of Duty Mobile → Perfil → ícone Legal e Privacidade / Básico para copiar o teu UID numérico.",
  },
  fortnite: {
    label: "Epic Games ID / Nickname",
    placeholder: "Ex.: AlphaMz_99",
    prefix: "Epic",
    hint: "Indica exactamente o nome de utilizador Epic Games ligado à tua conta Fortnite.",
  },
  roblox: {
    label: "Username do Roblox",
    placeholder: "Ex.: @AlphaPlayerMZ",
    prefix: "@",
    hint: "Indica o teu nome de utilizador exacto (username) do Roblox — não é o nome de exibição.",
  },
};

/** Cartões-presente e subscrições digitais não pedem ID de jogo: a entrega é digital ao próprio cliente. */
export function gameIdField(gameId: string): GameIdRequirement {
  return GAME_ID_FIELDS[gameId] ?? null;
}

export function isGiftCard(group: string): boolean {
  return group === "Cartões-presente" || group === "Plataformas";
}
