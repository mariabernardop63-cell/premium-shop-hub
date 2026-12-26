export type DigitalProduct = {
  id: string;
  name: string;
  subtitle: string;
  price: string;
  detail: string;
  gameId: string;
  group: "Cartões-presente" | "Plataformas";
  brand: string;
  keywords: string;
};

export const GIFT_CARDS: DigitalProduct[] = [
  {
    id: "gc-apple-10",
    name: "Apple Gift Card — USD 10",
    subtitle: "App Store & iTunes · Código digital",
    price: "720 MT",
    detail: "Entrega digital imediata",
    gameId: "apple",
    group: "Cartões-presente",
    brand: "Apple",
    keywords: "apple gift card itunes app store ios",
  },
  {
    id: "gc-google-play-10",
    name: "Google Play — USD 10",
    subtitle: "Apps, jogos e subscrições Android",
    price: "710 MT",
    detail: "Código digital Play Store",
    gameId: "google-play",
    group: "Cartões-presente",
    brand: "Google Play",
    keywords: "google play android gift card",
  },
  {
    id: "gc-psn-10",
    name: "PlayStation PSN — USD 10",
    subtitle: "PS4 & PS5 · Saldo digital",
    price: "740 MT",
    detail: "Código digital PSN",
    gameId: "playstation",
    group: "Cartões-presente",
    brand: "PlayStation",
    keywords: "playstation psn ps4 ps5 gift card sony",
  },
  {
    id: "gc-steam-10",
    name: "Steam Wallet — USD 10",
    subtitle: "Jogos e itens na carteira Steam",
    price: "730 MT",
    detail: "Código digital Steam",
    gameId: "steam",
    group: "Cartões-presente",
    brand: "Steam",
    keywords: "steam wallet pc gift card",
  },
  {
    id: "gc-roblox-10",
    name: "Roblox Gift Card — USD 10",
    subtitle: "Resgata Robux e itens no Roblox",
    price: "695 MT",
    detail: "Código digital Roblox",
    gameId: "roblox",
    group: "Cartões-presente",
    brand: "Roblox",
    keywords: "roblox gift card robux",
  },
  {
    id: "gc-psn-20",
    name: "PlayStation PSN — USD 20",
    subtitle: "PS4 & PS5 · Saldo alargado",
    price: "1.450 MT",
    detail: "Código digital PSN",
    gameId: "playstation",
    group: "Cartões-presente",
    brand: "PlayStation",
    keywords: "playstation psn ps4 ps5 gift card 20",
  },
];

export const PLATFORM_PLANS: DigitalProduct[] = [
  {
    id: "plat-spotify-1m",
    name: "Spotify Premium Individual",
    subtitle: "1 mês · Música sem anúncios",
    price: "290 MT",
    detail: "Ativação ou código digital",
    gameId: "spotify",
    group: "Plataformas",
    brand: "Spotify",
    keywords: "spotify premium musica streaming individual",
  },
  {
    id: "plat-spotify-3m",
    name: "Spotify Premium Trimestral",
    subtitle: "3 meses · Subscrição contínua",
    price: "790 MT",
    detail: "Entrega digital em minutos",
    gameId: "spotify",
    group: "Plataformas",
    brand: "Spotify",
    keywords: "spotify premium 3 meses trimestral musica",
  },
  {
    id: "plat-netflix-hd",
    name: "Netflix Padrão HD",
    subtitle: "1 mês · Filmes e séries em HD",
    price: "450 MT",
    detail: "Acesso digital garantido",
    gameId: "netflix",
    group: "Plataformas",
    brand: "Netflix",
    keywords: "netflix streaming filmes series hd",
  },
  {
    id: "plat-netflix-4k",
    name: "Netflix Premium 4K",
    subtitle: "1 mês · Qualidade Ultra HD 4K",
    price: "650 MT",
    detail: "Acesso digital garantido",
    gameId: "netflix",
    group: "Plataformas",
    brand: "Netflix",
    keywords: "netflix premium 4k ultra hd streaming",
  },
];
