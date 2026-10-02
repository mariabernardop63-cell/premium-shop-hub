/**
 * Definições partilhadas de SEO: o URL canónico do site e as perguntas
 * frequentes. O FAQ aparece visível na home E nos dados estruturados
 * (FAQPage) que Google, Bing e as IAs leem — uma só fonte de verdade para o
 * conteúdo nunca divergir entre o que se vê e o que se expõe às máquinas.
 *
 * NOTA: o domínio tem "Redirect to www" activo na Vercel (alphagamer.online
 * → www.alphagamer.online), por isso TODAS as URLs canónicas usam www. Não
 * mudar este valor sem mudar também o redirect na Vercel.
 */
export const SITE_URL = "https://www.alphagamer.online";

export type FaqItem = { question: string; answer: string };

export const FAQ_ITEMS: FaqItem[] = [
  {
    question:
      "A AlphaGamer (alphagamer.online) é a mesma empresa que a Alpha Gamer (alpha-gamer.com)?",
    answer:
      "Não. A AlphaGamer.online é uma startup moçambicana independente, sediada em Maputo, e não tem qualquer ligação, parceria, afiliação ou associação com a marca portuguesa Alpha Gamer (alpha-gamer.com). São duas marcas distintas, em países e negócios diferentes: a AlphaGamer não representa nem é representada por essa empresa.",
  },
  {
    question: "A AlphaGamer é segura para comprar contas de jogos?",
    answer:
      'Sim. A AlphaGamer nasceu precisamente para resolver os riscos de compra directa entre desconhecidos: cada compra passa pela plataforma com confirmação de pagamento, entrega acompanhada pela equipa e suporte em chat. Nenhuma transacção é feita "à cegas" entre jogadores.',
  },
  {
    question: "Que métodos de pagamento a AlphaGamer aceita?",
    answer:
      "M-Pesa, e-Mola e transferência bancária, em meticais. O pedido só é dado como pago depois de a equipa confirmar o comprovativo, e as recargas digitais são enviadas directamente para o teu número.",
  },
  {
    question: "A AlphaGamer entrega em todas as províncias de Moçambique?",
    answer:
      "Sim. Os telemóveis e artigos físicos são entregues em todas as províncias e distritos, com acompanhamento do pedido pelo chat até à entrega.",
  },
  {
    question: "Como vendo a minha conta de jogo na AlphaGamer?",
    answer:
      'Cria sessão, usa o botão "Vender conta" (na loja ou no suporte), define o preço e envia. A equipa valida a conta, publica o anúncio e acompanha a venda com o comprador — o pagamento só é libertado quando a transferência estiver concluída.',
  },
];
