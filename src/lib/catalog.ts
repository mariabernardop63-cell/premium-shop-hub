import { Coins, Crown, Gem, Gift, LayoutGrid, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const WHATSAPP_NUMBER = "258835030915";

export const whatsappLink = (message?: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

export type Game = {
  id: string;
  name: string;
  logo?: string;
  logoClass?: string;
  chipLogo?: string;
  chipLogoClass?: string;
  /** Bandeira mostrada no canto do cartão (ex.: 🇧🇷). */
  flag?: string;
  icon: LucideIcon;
};

export const games: Game[] = [
  { id: "tudo", name: "Tudo", icon: LayoutGrid },
  {
    id: "free-fire",
    name: "Free Fire África",
    logo: "/garena-g.png",
    logoClass: "h-9",
    icon: Gem,
  },
  {
    id: "free-fire-br",
    name: "Free Fire Brasil",
    logo: "/garena-g.png",
    logoClass: "h-9",
    flag: "🇧🇷",
    icon: Gem,
  },
  {
    id: "efootball",
    name: "eFootball IOS",
    logo: "/logos/efootball.svg",
    logoClass: "h-9 brightness-0 invert",
    icon: Trophy,
  },
  {
    id: "pubg",
    name: "PUBG Mobile",
    logo: "/logos/pubg.svg",
    logoClass: "h-8 brightness-0 invert",
    icon: Coins,
  },
  {
    id: "roblox",
    name: "Roblox",
    logo: "/logos/roblox.svg",
    logoClass: "h-7 brightness-0 invert",
    chipLogo: "/logos/roblox-icon.svg",
    chipLogoClass: "h-6 brightness-0 invert",
    icon: Gift,
  },
  {
    id: "codm",
    name: "Call of Duty",
    logo: "/logos/cod.svg",
    logoClass: "h-7 brightness-0 invert",
    icon: Coins,
  },
  {
    id: "fortnite",
    name: "Fortnite",
    logo: "/logos/fortnite.svg",
    logoClass: "h-7 brightness-0 invert",
    icon: Crown,
  },
];

export const gameById = (id: string) => games.find((game) => game.id === id);

/** Bandeira do jogo para o canto dos cartões (ex.: 🇧🇷), quando houver. */
export const gameFlag = (gameId: string) => games.find((game) => game.id === gameId)?.flag;

export type Pkg = {
  id: string;
  game: string;
  name: string;
  group: string;
  detail: string;
  price: string;
  icon: LucideIcon;
};

/** Nome do jogo do pacote, em português (ex.: "Free Fire África"). */
export const packageGameName = (pkg: Pick<Pkg, "game">): string =>
  gameById(pkg.game)?.name ?? pkg.game;

/**
 * Alcance mostrado no cartão: as assinaturas (Brasil e África) são globais e as
 * recargas do Free Fire África são do servidor africano.
 */
export const packageScope = (pkg: Pick<Pkg, "game" | "group">): string | null => {
  if (pkg.group === "Subscrições") return "Global";
  if (pkg.game === "free-fire") return "Servidor Africano";
  return null;
};

export const packages: Pkg[] = [
  {
    id: "ff-100",
    game: "free-fire",
    name: "100 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "78 MT",
    icon: Gem,
  },
  {
    id: "ff-210",
    game: "free-fire",
    name: "210 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "150 MT",
    icon: Gem,
  },
  {
    id: "ff-530",
    game: "free-fire",
    name: "530 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "365 MT",
    icon: Gem,
  },
  {
    id: "ff-1080",
    game: "free-fire",
    name: "1.080 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "725 MT",
    icon: Gem,
  },
  {
    id: "ff-2200",
    game: "free-fire",
    name: "2.200 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "1.440 MT",
    icon: Gem,
  },
  {
    id: "ff-weekly-lite",
    game: "free-fire",
    name: "Weekly Lite",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "105 MT",
    icon: Crown,
  },
  {
    id: "ff-weekly-membership",
    game: "free-fire",
    name: "Weekly Membership",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "160 MT",
    icon: Crown,
  },
  {
    id: "ff-monthly-membership",
    game: "free-fire",
    name: "Monthly Membership",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "660 MT",
    icon: Crown,
  },
  {
    id: "ffbr-100",
    game: "free-fire-br",
    name: "100 + 10 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "70 MT",
    icon: Gem,
  },
  {
    id: "ffbr-210",
    game: "free-fire-br",
    name: "210 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "150 MT",
    icon: Gem,
  },
  {
    id: "ffbr-310",
    game: "free-fire-br",
    name: "310 + 31 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "205 MT",
    icon: Gem,
  },
  {
    id: "ffbr-520",
    game: "free-fire-br",
    name: "520 + 52 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "305 MT",
    icon: Gem,
  },
  {
    id: "ffbr-1060",
    game: "free-fire-br",
    name: "1.060 + 106 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "640 MT",
    icon: Gem,
  },
  {
    id: "ffbr-2180",
    game: "free-fire-br",
    name: "2.180 + 218 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "1.245 MT",
    icon: Gem,
  },
  {
    id: "ffbr-5600",
    game: "free-fire-br",
    name: "5.600 + 560 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "2.950 MT",
    icon: Gem,
  },
  {
    id: "ffbr-22400",
    game: "free-fire-br",
    name: "22.400 + 2.240 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "11.750 MT",
    icon: Gem,
  },
  {
    id: "ffbr-weekly-lite",
    game: "free-fire-br",
    name: "Weekly Lite",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "105 MT",
    icon: Crown,
  },
  {
    id: "ffbr-weekly-membership",
    game: "free-fire-br",
    name: "Weekly Membership",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "160 MT",
    icon: Crown,
  },
  {
    id: "ffbr-monthly-membership",
    game: "free-fire-br",
    name: "Monthly Membership",
    group: "Subscrições",
    detail: "entrega rápida · recarga instantânea",
    price: "660 MT",
    icon: Crown,
  },
  {
    id: "ef-130",
    game: "efootball",
    name: "130 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "115 MT",
    icon: Trophy,
  },
  {
    id: "ef-300",
    game: "efootball",
    name: "300 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "190 MT",
    icon: Trophy,
  },
  {
    id: "ef-550",
    game: "efootball",
    name: "550 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "315 MT",
    icon: Trophy,
  },
  {
    id: "ef-750",
    game: "efootball",
    name: "750 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "420 MT",
    icon: Trophy,
  },
  {
    id: "ef-1040",
    game: "efootball",
    name: "1.040 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "560 MT",
    icon: Trophy,
  },
  {
    id: "ef-2130",
    game: "efootball",
    name: "2.130 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "1.090 MT",
    icon: Trophy,
  },
  {
    id: "ef-3250",
    game: "efootball",
    name: "3.250 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "1.640 MT",
    icon: Trophy,
  },
  {
    id: "ef-5700",
    game: "efootball",
    name: "5.700 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "2.570 MT",
    icon: Trophy,
  },
  {
    id: "ef-12800",
    game: "efootball",
    name: "12.800 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "5.400 MT",
    icon: Trophy,
  },
  {
    id: "ef-16050",
    game: "efootball",
    name: "16.050 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "7.500 MT",
    icon: Trophy,
  },
  {
    id: "ef-18500",
    game: "efootball",
    name: "18.500 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "8.850 MT",
    icon: Trophy,
  },
  {
    id: "ef-25600",
    game: "efootball",
    name: "25.600 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "12.850 MT",
    icon: Trophy,
  },
  {
    id: "ef-38400",
    game: "efootball",
    name: "38.400 Coins",
    group: "Recargas",
    detail: "iOS · recarga instantânea",
    price: "20.350 MT",
    icon: Trophy,
  },
  {
    id: "pubg-60",
    game: "pubg",
    name: "60 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "75 MT",
    icon: Coins,
  },
  {
    id: "pubg-300",
    game: "pubg",
    name: "300 + 25 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "350 MT",
    icon: Coins,
  },
  {
    id: "pubg-600",
    game: "pubg",
    name: "600 + 60 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "700 MT",
    icon: Coins,
  },
  {
    id: "pubg-1500",
    game: "pubg",
    name: "1.500 + 300 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "1.740 MT",
    icon: Coins,
  },
  {
    id: "pubg-3000",
    game: "pubg",
    name: "3.000 + 850 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "3.465 MT",
    icon: Coins,
  },
  {
    id: "pubg-6000",
    game: "pubg",
    name: "6.000 + 2.100 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "6.925 MT",
    icon: Coins,
  },
  {
    id: "pubg-24000",
    game: "pubg",
    name: "24.000 + 8.400 UC",
    group: "Recargas",
    detail: "entrega rápida · recarga instantânea",
    price: "27.550 MT",
    icon: Coins,
  },
  {
    id: "rbx-10",
    game: "roblox",
    name: "USD 10",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "695 MT",
    icon: Gift,
  },
  {
    id: "rbx-15",
    game: "roblox",
    name: "USD 15",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "1.040 MT",
    icon: Gift,
  },
  {
    id: "rbx-20",
    game: "roblox",
    name: "USD 20",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "1.380 MT",
    icon: Gift,
  },
  {
    id: "rbx-25",
    game: "roblox",
    name: "USD 25",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "1.725 MT",
    icon: Gift,
  },
  {
    id: "rbx-75",
    game: "roblox",
    name: "USD 75",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "5.150 MT",
    icon: Gift,
  },
  {
    id: "rbx-100",
    game: "roblox",
    name: "USD 100",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "6.840 MT",
    icon: Gift,
  },
  {
    id: "rbx-150",
    game: "roblox",
    name: "USD 150",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "10.300 MT",
    icon: Gift,
  },
  {
    id: "rbx-200",
    game: "roblox",
    name: "USD 200",
    group: "Cartões-presente",
    detail: "gift card · entrega rápida",
    price: "13.730 MT",
    icon: Gift,
  },
  {
    id: "codm-80",
    game: "codm",
    name: "80 CP",
    group: "Recargas",
    detail: "COD Points · entrega rápida",
    price: "110 MT",
    icon: Coins,
  },
  {
    id: "codm-420",
    game: "codm",
    name: "420 CP",
    group: "Recargas",
    detail: "COD Points · entrega rápida",
    price: "495 MT",
    icon: Coins,
  },
  {
    id: "codm-880",
    game: "codm",
    name: "880 CP",
    group: "Recargas",
    detail: "COD Points · entrega rápida",
    price: "980 MT",
    icon: Coins,
  },
  {
    id: "codm-2400",
    game: "codm",
    name: "2.400 CP",
    group: "Recargas",
    detail: "COD Points · entrega rápida",
    price: "2.450 MT",
    icon: Coins,
  },
  {
    id: "fn-1000",
    game: "fortnite",
    name: "1.000 V-Bucks",
    group: "Recargas",
    detail: "V-Bucks · entrega rápida",
    price: "580 MT",
    icon: Crown,
  },
  {
    id: "fn-2800",
    game: "fortnite",
    name: "2.800 V-Bucks",
    group: "Recargas",
    detail: "V-Bucks · entrega rápida",
    price: "1.490 MT",
    icon: Crown,
  },
  {
    id: "fn-5000",
    game: "fortnite",
    name: "5.000 V-Bucks",
    group: "Recargas",
    detail: "V-Bucks · entrega rápida",
    price: "2.450 MT",
    icon: Crown,
  },
  {
    id: "fn-13500",
    game: "fortnite",
    name: "13.500 V-Bucks",
    group: "Recargas",
    detail: "V-Bucks · entrega rápida",
    price: "5.750 MT",
    icon: Crown,
  },
];

export const packagesByPage = (game: string, page: number, perPage = 6) => {
  const filtered = game === "tudo" ? packages : packages.filter((item) => item.game === game);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(Math.max(page, 0), totalPages - 1);
  return {
    filtered,
    totalPages,
    page: current,
    items: filtered.slice(current * perPage, current * perPage + perPage),
  };
};

export type Account = {
  id: string;
  name: string;
  game: string;
  gameLabel: string;
  /** ID da conta no jogo, preenchido pelo admin e mostrado no detalhe. */
  accountId: string;
  level: number;
  created: number;
  region: string;
  prime: string;
  price: string;
  image: string;
  cardImage?: string | undefined;
  status: string;
  summary: string;
  description: string;
  highlights: string[];
  gallery: string[];
  negotiable: boolean;
};

export const accountCardImage = (account: Account) => account.cardImage || account.image;

export type AccountFilters = {
  game: string;
  level: string;
  year: string;
  region: string;
};

export const filterAccountList = (list: Account[], filters: AccountFilters) =>
  list.filter((account) => {
    if (filters.game !== "tudo" && account.game !== filters.game) return false;
    if (filters.region !== "tudo" && account.region !== filters.region) return false;
    if (filters.year !== "tudo" && String(account.created) !== filters.year) return false;
    if (filters.level !== "tudo") {
      const min = Number(filters.level);
      if (account.level < min) return false;
    }
    return true;
  });

export type Phone = {
  id: string;
  name: string;
  brand: string;
  detail: string;
  price: string;
  image: string;
  cardImage?: string | undefined;
  gallery?: string[] | undefined;
  condition: "novo" | "2mao";
  description: string;
  specs: { label: string; value: string }[];
  features: string[];
};

export const phones: Phone[] = [
  {
    id: "oppo-r11s",
    name: "Oppo R11s",
    brand: "Oppo",
    detail: "novo",
    price: "5.500 MT",
    image: "/r11s.png",
    condition: "novo",
    description:
      "Oppo R11s em condição de loja, com ecrã de 6 polegadas e câmara dupla. Testado peça a peça na AlphaGamer antes de sair da loja.",
    specs: [
      { label: "Memória RAM", value: "4 GB" },
      { label: "Armazenamento", value: "64 GB" },
      { label: "Ecrã", value: '6,0" AMOLED' },
      { label: "Bateria", value: "3200 mAh" },
      { label: "Processador", value: "Snapdragon 660" },
      { label: "Estado", value: "Novo" },
    ],
    features: [
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "oppo-r15",
    name: "Oppo R15",
    brand: "Oppo",
    detail: "novo",
    price: "6.500 MT",
    image: "/r15.png",
    condition: "novo",
    description:
      "Oppo R15 com ecrã Notch de 6,28 polegadas e 6 GB de RAM. Um dos modelos mais pedidos da loja, ideal para jogar e criar conteúdo.",
    specs: [
      { label: "Memória RAM", value: "6 GB" },
      { label: "Armazenamento", value: "128 GB" },
      { label: "Ecrã", value: '6,28" AMOLED' },
      { label: "Bateria", value: "3415 mAh" },
      { label: "Processador", value: "Helio P60" },
      { label: "Estado", value: "Novo" },
    ],
    features: [
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "galaxy-s10",
    name: "Samsung Galaxy S10",
    brand: "Samsung",
    detail: "novo",
    price: "8.900 MT",
    image: "/s10.png",
    condition: "novo",
    description:
      "Samsung Galaxy S10, o topo de gama da série S com câmara tripla e ecrã Dynamic AMOLED. Desempenho forte para jogos e multitasking.",
    specs: [
      { label: "Memória RAM", value: "8 GB" },
      { label: "Armazenamento", value: "128 GB" },
      { label: "Ecrã", value: '6,1" Dynamic AMOLED' },
      { label: "Bateria", value: "3400 mAh" },
      { label: "Processador", value: "Exynos 9820" },
      { label: "Estado", value: "Novo" },
    ],
    features: [
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "oppo-a5s",
    name: "Oppo A5s",
    brand: "Oppo",
    detail: "novo · testado na loja",
    price: "3.900 MT",
    image: "/a5s.png",
    condition: "novo",
    description:
      "Oppo A5s com bateria de 4230 mAh e ecrã de 6,2 polegadas. Testado peça a peça na AlphaGamer antes de sair da loja.",
    specs: [
      { label: "Memória RAM", value: "3 GB" },
      { label: "Armazenamento", value: "32 GB" },
      { label: "Ecrã", value: '6,2" IPS' },
      { label: "Bateria", value: "4230 mAh" },
      { label: "Processador", value: "Helio P35" },
      { label: "Estado", value: "2ª mão · testado na loja" },
    ],
    features: [
      "Testado peça a peça antes de sair da loja",
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
];

export const phoneById = (id: string) => phones.find((phone) => phone.id === id);

export const phoneCardImage = (phone: Phone) => phone.cardImage || phone.image;

export type PhoneCondition = "tudo" | "novo" | "2mao";

export const searchPhoneList = (
  list: Phone[],
  query: string,
  condition: PhoneCondition = "tudo",
) => {
  const term = query.trim().toLowerCase();
  return list.filter((phone) => {
    if (condition !== "tudo" && phone.condition !== condition) return false;
    if (!term) return true;
    return (
      phone.name.toLowerCase().includes(term) ||
      phone.brand.toLowerCase().includes(term) ||
      phone.detail.toLowerCase().includes(term)
    );
  });
};

export const searchPhones = (query: string, condition: PhoneCondition = "tudo") =>
  searchPhoneList(phones, query, condition);
