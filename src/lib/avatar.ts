/**
 * Avatares de iniciais: cada membro recebe uma cor de fundo fixa (derivada do
 * nome) para a comunidade parecer diversa — uns laranja, outros azul, verde,
 * roxo, etc.
 */
const AVATAR_COLORS = [
  "#e9713a", // laranja
  "#3a7bd5", // azul
  "#0f9d58", // verde
  "#8b5cf6", // roxo
  "#ec4899", // rosa
  "#0ea5e9", // ciano
  "#ef4444", // vermelho
  "#f59e0b", // âmbar
];

export const avatarColorFor = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 100003;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!;
};

export const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
};
