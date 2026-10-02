/** Ofertas mostradas como cartões dentro dos chats (grupo e suporte). */
export type ChatAd = { tag: string; title: string; text: string; cta: string };

export const CHAT_ADS: ChatAd[] = [
  {
    tag: "Recarga Free Fire",
    title: "100 diamantes por 78 MT",
    text: "Entrega instantânea no servidor africano — recarrega agora e continua a jogar sem parar.",
    cta: "Comprar · 78 MT",
  },
  {
    tag: "Contas prontas",
    title: "ACC Free Fire à venda",
    text: "Nível, ID e fotos visíveis antes da compra, com entrega acompanhada pela equipa.",
    cta: "Ver contas",
  },
  {
    tag: "Vender conta",
    title: "Tens uma conta parada?",
    text: "Vende-a na AlphaGamer: o preço é definido por ti e nós tratamos do resto.",
    cta: "Vender conta",
  },
  {
    tag: "Loja AlphaGamer",
    title: "Smartphones novos e 2ª mão",
    text: "Entrega em todas as províncias de Moçambique, com compra protegida.",
    cta: "Ver loja",
  },
  {
    tag: "Campanha de convites",
    title: "Convida 10 pessoas e ganha 100 diamantes",
    text: "Cada pessoa faz uma recarga e o prémio é teu. O teu link e o progresso estão no perfil.",
    cta: "Ver progresso",
  },
  {
    tag: "Sorteio Oppo R15",
    title: "Joga, recarrega e ganha um Oppo R15!",
    text: "Mais de 20 recargas até 10 de Outubro entram no sorteio de 20 smartphones, com entrega grátis.",
    cta: "Fazer recarga",
  },
];
