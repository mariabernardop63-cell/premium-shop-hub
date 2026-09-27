import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso — AlphaGamer" },
      {
        name: "description",
        content:
          "Termos de uso da loja AlphaGamer: compras, pagamentos, entregas e responsabilidades.",
      },
    ],
  }),
  component: TermsPage,
});

const SECTIONS: { id: string; title: string; paragraphs: string[]; items?: string[] }[] = [
  {
    id: "aceitacao",
    title: "1. Aceitação dos Termos",
    paragraphs: [
      "Ao acederes à loja AlphaGamer, criares conta ou realizares uma compra, aceitas estes Termos de Uso na íntegra. Se não concordares com alguma parte, não uses os nossos serviços.",
      "Estes Termos podem ser actualizados a qualquer momento. A versão vigente é sempre a publicada nesta página, com a data de actualização no final do documento.",
    ],
  },
  {
    id: "servicos",
    title: "2. Serviços prestados",
    paragraphs: ["A AlphaGamer disponibiliza produtos e serviços digitais e físicos:"],
    items: [
      "Recargas e gift cards para jogos (Free Fire, PUBG Mobile, Roblox, eFootball, Call of Duty, Clash Royale, EA FC 27, Mobile Legends).",
      "Compra e venda de contas de jogos, com acompanhamento da equipa.",
      "Telemóveis em stock, com entrega para todas as províncias e distritos.",
      "Suporte ao cliente por chat e WhatsApp.",
    ],
  },
  {
    id: "conta",
    title: "3. Conta e segurança",
    paragraphs: [
      "Para criares conta precisas de um email válido e uma password. Ficás responsável por manter a confidencialidade das tuas credenciais e por todas as actividades realizadas na tua conta.",
      "O registo é confirmado por código enviado por email (OTP). A conta só fica activa depois de confirmares esse código.",
      "Deves usar um email real e actualizado, pois ele é usado para confirmações, recuperação de password e comunicações sobre pedidos.",
    ],
  },
  {
    id: "pedidos",
    title: "4. Pedidos, pagamentos e entregas",
    paragraphs: [
      "Os preços são apresentados em meticais (MT) e podem ser alterados sem aviso prévio, excepto para pedidos já confirmados.",
      "Os pagamentos são processados por M-Pesa e e-Mola. A recarga ou entrega é iniciada após a confirmação do pagamento.",
      "O prazo de entrega dos produtos digitais é, em regra, imediato ou inferior a 30 minutos; telemóveis seguem o prazo acordado no momento da compra.",
    ],
  },
  {
    id: "cancelamento",
    title: "5. Cancelamentos, trocas e devoluções",
    paragraphs: [
      "Como os produtos digitais são entregues de forma imediata, a devolução só é aplicável quando existe erro do nosso lado (valor errado, produto errado ou falta de entrega).",
      "Nesses casos, corrigimos o pedido ou devolvemos o valor pago através do mesmo método de pagamento, no prazo de até 7 dias úteis.",
      "Telemóveis podem ser trocados em caso de defeito de fabrico, apresentando a embalagem e o comprovativo, dentro de 7 dias após a entrega.",
    ],
  },
  {
    id: "venda-contas",
    title: "6. Venda de contas",
    paragraphs: [
      "Ao venderes uma conta através da AlphaGamer, declaras que és o legítimo proprietário e que a conta não está sujeita a litígios, burlas ou restrições da plataforma do jogo.",
      "A equipa faz a avaliação e procura comprador; a comissão de serviço, se aplicável, é acordada antes da negociação.",
      "É proibido usar a AlphaGamer para lavagem de dinheiro, fraude ou qualquer actividade ilegal.",
    ],
  },
  {
    id: "responsabilidade",
    title: "7. Responsabilidade",
    paragraphs: [
      "A AlphaGamer responde pelos defeitos e falhas de entrega dos seus produtos, dentro dos limites da lei moçambicana.",
      "Não nos responsabilizamos por perdas causadas por informações incorrectas fornecidas pelo cliente (email, número de telefone, identificador de conta ou nickname).",
      "O uso dos produtos depende das políticas de cada jogo; recomenda-se a leitura das regras de cada plataforma.",
    ],
  },
  {
    id: "contacto",
    title: "8. Contacto e lei aplicável",
    paragraphs: [
      "Estes Termos são regidos pela lei moçambicana. Qualquer litígio será resolvido nos tribunais da Comarca de Maputo, sem prejuízo de resolução amigável por via do suporte.",
      "Dúvidas sobre estes Termos: suporte@alphagamer.co.mz ou pelo chat da loja.",
    ],
  },
];

function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="font-mono text-xs uppercase tracking-widest text-accent">Legal</p>
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Termos de Uso</h1>
      <p className="mt-4 max-w-[70ch] text-muted-foreground">
        Estes termos regulam o uso da loja AlphaGamer, incluindo compras, pagamentos, entregas e a
        venda de contas. Lê com atenção — ao continuares, concordas com o que está escrito aqui.
      </p>

      <nav
        aria-label="Sumário"
        className="mt-8 rounded-xl border border-border bg-surface p-4 sm:p-5"
      >
        <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Nesta página
        </h2>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="font-display text-xl font-semibold sm:text-2xl">{section.title}</h2>
            <div className="mt-3 space-y-3 text-muted-foreground">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="max-w-[75ch]">
                  {paragraph}
                </p>
              ))}
              {section.items && (
                <ul className="mt-3 space-y-2">
                  {section.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-12 border-t border-border pt-6 font-mono text-xs text-muted-foreground">
        Última actualização: 27 de Setembro de 2026 · AlphaGamer, Moçambique
      </p>
    </div>
  );
}
