import { Coins, Crosshair, Crown, Gem, Gift, LayoutGrid, Target, Trophy, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const commons = (file: string) => `https://commons.wikimedia.org/wiki/Special:FilePath/${file}`;
const enwiki = (file: string) => `https://en.wikipedia.org/wiki/Special:FilePath/${file}`;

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
  icon: LucideIcon;
};

export const games: Game[] = [
  { id: "tudo", name: "Tudo", icon: LayoutGrid },
  {
    id: "free-fire",
    name: "Garena Free Fire",
    logo: "/garena-g.png",
    logoClass: "h-9",
    icon: Gem,
  },
  {
    id: "pubg",
    name: "PUBG Mobile",
    logo: "https://upload.wikimedia.org/wikipedia/commons/2/27/PUBG_Mobile_simple_logo_black.svg",
    logoClass: "h-8 brightness-0 invert",
    icon: Coins,
  },
  {
    id: "roblox",
    name: "Roblox",
    logo: "https://upload.wikimedia.org/wikipedia/commons/4/4b/Roblox_Logo_2022.svg",
    logoClass: "h-7 brightness-0 invert",
    chipLogo: commons("Roblox_player_icon_black.svg"),
    chipLogoClass: "h-6 brightness-0 invert",
    icon: Gift,
  },
  {
    id: "efootball",
    name: "eFootball",
    logo: "https://upload.wikimedia.org/wikipedia/commons/e/ee/EFootball_logo.svg",
    logoClass: "h-9 brightness-0 invert",
    icon: Trophy,
  },
  {
    id: "call-of-duty",
    name: "Call of Duty",
    logo: commons("Call_of_Duty_logo_2023.svg"),
    logoClass: "h-7 brightness-0 invert",
    icon: Crosshair,
  },
  {
    id: "clash-royale",
    name: "Clash Royale",
    logo: enwiki("Clash_Royale_game_logo.png"),
    logoClass: "h-9",
    icon: Crown,
  },
  {
    id: "fc-27",
    name: "EA FC 27",
    logo: commons("EA_Sports_FC_logo.svg"),
    logoClass: "h-8",
    icon: Target,
  },
  {
    id: "mobile-legends",
    name: "Mobile Legends",
    logo: commons("Mobile_Legends_Logo.webp"),
    logoClass: "h-9",
    icon: Zap,
  },
];

export const gameById = (id: string) => games.find((game) => game.id === id);

export type Pkg = {
  id: string;
  game: string;
  name: string;
  group: string;
  detail: string;
  price: string;
  icon: LucideIcon;
};

export const packages: Pkg[] = [
  {
    id: "ff-100",
    game: "free-fire",
    name: "100 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "76 MT",
    icon: Gem,
  },
  {
    id: "ff-210",
    game: "free-fire",
    name: "210 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "147 MT",
    icon: Gem,
  },
  {
    id: "ff-530",
    game: "free-fire",
    name: "530 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "365 MT",
    icon: Gem,
  },
  {
    id: "ff-1060",
    game: "free-fire",
    name: "1060 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "698 MT",
    icon: Gem,
  },
  {
    id: "ff-2180",
    game: "free-fire",
    name: "2180 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1390 MT",
    icon: Gem,
  },
  {
    id: "ff-5600",
    game: "free-fire",
    name: "5600 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "3450 MT",
    icon: Gem,
  },
  {
    id: "pubg-60",
    game: "pubg",
    name: "60 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "71 MT",
    icon: Coins,
  },
  {
    id: "pubg-325",
    game: "pubg",
    name: "325 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "340 MT",
    icon: Coins,
  },
  {
    id: "pubg-660",
    game: "pubg",
    name: "660 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "675 MT",
    icon: Coins,
  },
  {
    id: "pubg-1800",
    game: "pubg",
    name: "1800 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1780 MT",
    icon: Coins,
  },
  {
    id: "pubg-3850",
    game: "pubg",
    name: "3850 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "3650 MT",
    icon: Coins,
  },
  {
    id: "pubg-8100",
    game: "pubg",
    name: "8100 UC",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "7300 MT",
    icon: Coins,
  },
  {
    id: "rbx-100",
    game: "roblox",
    name: "100 Robux",
    group: "Gift cards",
    detail: "gift card · entrega rápida",
    price: "220 MT",
    icon: Gift,
  },
  {
    id: "rbx-400",
    game: "roblox",
    name: "400 Robux",
    group: "Gift cards",
    detail: "gift card · entrega rápida",
    price: "830 MT",
    icon: Gift,
  },
  {
    id: "rbx-800",
    game: "roblox",
    name: "800 Robux",
    group: "Gift cards",
    detail: "gift card · entrega rápida",
    price: "1600 MT",
    icon: Gift,
  },
  {
    id: "rbx-1700",
    game: "roblox",
    name: "1700 Robux",
    group: "Gift cards",
    detail: "gift card · entrega rápida",
    price: "3300 MT",
    icon: Gift,
  },
  {
    id: "ef-100",
    game: "efootball",
    name: "100 eFootball Coins",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "130 MT",
    icon: Trophy,
  },
  {
    id: "ef-500",
    game: "efootball",
    name: "500 eFootball Coins",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "620 MT",
    icon: Trophy,
  },
  {
    id: "ef-1000",
    game: "efootball",
    name: "1000 eFootball Coins",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1190 MT",
    icon: Trophy,
  },
  {
    id: "cod-80",
    game: "call-of-duty",
    name: "80 CP",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "95 MT",
    icon: Crosshair,
  },
  {
    id: "cod-420",
    game: "call-of-duty",
    name: "420 CP",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "470 MT",
    icon: Crosshair,
  },
  {
    id: "cod-1080",
    game: "call-of-duty",
    name: "1080 CP",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1150 MT",
    icon: Crosshair,
  },
  {
    id: "cr-60",
    game: "clash-royale",
    name: "60 Gemas",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "85 MT",
    icon: Crown,
  },
  {
    id: "cr-300",
    game: "clash-royale",
    name: "300 Gemas",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "400 MT",
    icon: Crown,
  },
  {
    id: "cr-1000",
    game: "clash-royale",
    name: "1000 Gemas",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1250 MT",
    icon: Crown,
  },
  {
    id: "fc-1050",
    game: "fc-27",
    name: "1050 FC Points",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "1450 MT",
    icon: Target,
  },
  {
    id: "fc-2800",
    game: "fc-27",
    name: "2800 FC Points",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "3500 MT",
    icon: Target,
  },
  {
    id: "ml-86",
    game: "mobile-legends",
    name: "86 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "95 MT",
    icon: Zap,
  },
  {
    id: "ml-172",
    game: "mobile-legends",
    name: "172 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "180 MT",
    icon: Zap,
  },
  {
    id: "ml-962",
    game: "mobile-legends",
    name: "962 Diamantes",
    group: "Recargas",
    detail: "entrega rápida · compra protegida",
    price: "950 MT",
    icon: Zap,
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
};

export const accounts: Account[] = [
  {
    id: "acc-1111",
    name: "ACC 1111",
    game: "free-fire",
    gameLabel: "Free Fire",
    level: 62,
    created: 2022,
    region: "África",
    prime: "Nível 3",
    price: "500 MT",
    image: "/acc-1111.jpg",
    status: "pronta a jogar",
    summary: "conta Free Fire · pronta a jogar",
    description:
      "Conta Free Fire ativa, com coleção de skins equipadas e progresso regular. Entregamos com acesso completo e apoio na troca de e-mail após a compra.",
    highlights: [
      "Skins permanentes de arma equipadas",
      "Troca de e-mail e senha acompanhada",
      "Sem sanções nem bloqueios ativos",
    ],
    gallery: ["/acc-1111.jpg"],
  },
  {
    id: "acc-2222",
    name: "ACC 2222",
    game: "pubg",
    gameLabel: "PUBG Mobile",
    level: 72,
    created: 2021,
    region: "América",
    prime: "Nível 5",
    price: "1600 MT",
    image: "/acc-1600.jpg",
    status: "nível 72",
    summary: "PUBG Mobile · nível 72",
    description:
      "Conta PUBG Mobile de alto nível, com clã ativo, arsenal completo e histórico limpo. Ideal para quem quer entrar direto em partidas competitivas.",
    highlights: [
      "Arsenal com armas e skins raras",
      "Clã ativo e histórico limpo",
      "Transferência de conta verificada",
    ],
    gallery: ["/acc-1600.jpg"],
  },
  {
    id: "acc-3333",
    name: "ACC 3333",
    game: "free-fire",
    gameLabel: "Free Fire",
    level: 58,
    created: 2024,
    region: "Brasil",
    prime: "Sem prime",
    price: "950 MT",
    image: "/acc-3.jpg",
    status: "pronta a jogar",
    summary: "conta Free Fire · pronta a jogar",
    description:
      "Conta Free Fire recente, criada em 2024, com personagens desbloqueados e progresso acelerado. Boa entrada para quem procura uma conta jovem e estável.",
    highlights: [
      "Personagens e emotes desbloqueados",
      "Conta jovem, sem histórico de baniu",
      "Apoio na recuperação incluído",
    ],
    gallery: ["/acc-3.jpg"],
  },
];

export const accountById = (id: string) => accounts.find((account) => account.id === id);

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

export const filterAccounts = (filters: AccountFilters) => filterAccountList(accounts, filters);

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
    detail: "novo · garantia da loja",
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
      { label: "Estado", value: "Novo · garantia da loja" },
    ],
    features: [
      "Garantia de 12 meses na loja",
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "oppo-r15",
    name: "Oppo R15",
    brand: "Oppo",
    detail: "novo · garantia da loja",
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
      { label: "Estado", value: "Novo · garantia da loja" },
    ],
    features: [
      "Garantia de 12 meses na loja",
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "galaxy-s10",
    name: "Samsung Galaxy S10",
    brand: "Samsung",
    detail: "novo · garantia da loja",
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
      { label: "Estado", value: "Novo · garantia da loja" },
    ],
    features: [
      "Garantia de 12 meses na loja",
      "Entrega para todas as províncias e distritos",
      "Apoio pós-venda no chat AlphaGamer",
    ],
  },
  {
    id: "oppo-a5s",
    name: "Oppo A5s",
    brand: "Oppo",
    detail: "2ª mão · garantia da loja",
    price: "3.900 MT",
    image: "/a5s.png",
    condition: "2mao",
    description:
      "Oppo A5s em segunda mão, com bateria de 4230 mAh e ecrã de 6,2 polegadas. Testado peça a peça na AlphaGamer e com garantia da loja.",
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
