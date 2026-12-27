import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso — AlphaGamer" },
      {
        name: "description",
        content:
          "Termos de Uso da plataforma AlphaGamer (alphagamer.online): recargas, gift cards, contas de jogos, pagamentos Push USSD e suporte em Moçambique.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/termos` }],
  }),
  component: TermsPage,
});

const SECTIONS: {
  id: string;
  title: string;
  paragraphs: string[];
  items?: string[];
}[] = [
  {
    id: "aceitacao",
    title: "1. Aceitação dos Termos",
    paragraphs: [
      "Ao aceder à plataforma AlphaGamer (https://www.alphagamer.online), iniciar sessão ou efectuar uma compra, concorda com os presentes Termos de Uso e com a nossa Política de Privacidade.",
      "Caso não concorde com qualquer disposição destes termos, deverá abster-se de utilizar os serviços da plataforma.",
    ],
  },
  {
    id: "servicos",
    title: "2. Serviços disponíveis na plataforma",
    paragraphs: [
      "A AlphaGamer é uma loja digital moçambicana dedicada a produtos e serviços para jogadores em Moçambique:",
    ],
    items: [
      "Recargas directas de jogos (Free Fire África, Free Fire Brasil, PUBG Mobile, eFootball, Roblox e títulos suportados): selecciona o pacote, indica o ID ou nome de utilizador do jogador e conclui o pagamento móvel.",
      "Gift cards e assinaturas de plataformas digitais: códigos digitais enviados após confirmação do pagamento.",
      "Contas de jogos (ACC) e mediação de negociações: compra directa ou envio de proposta via WhatsApp acompanhada pela equipa AlphaGamer até à transferência segura da conta.",
      "Programa de Indicações e suporte comunitário: partilha do link de convite no perfil pessoal e assistência através do chat da loja, grupo da comunidade e WhatsApp oficial.",
    ],
  },
  {
    id: "conta",
    title: "3. Conta de utilizador e autenticação",
    paragraphs: [
      "Pode criar conta através do Google OAuth («Continuar com o Google») ou através de endereço de e-mail com confirmação por código de uso único (OTP) e número de WhatsApp obrigatório.",
      "O utilizador é responsável por manter a confidencialidade das suas credenciais e pela exatidão dos dados fornecidos. A AlphaGamer nunca solicita palavras-passe nem códigos de PIN ou OTP por chat, chamada ou WhatsApp.",
    ],
  },
  {
    id: "pagamentos",
    title: "4. Pagamentos móveis (Push USSD) e entregas",
    paragraphs: [
      "Todos os preços são apresentados em meticais (MZN / MT). O processamento de pagamentos é efectuado através da infraestrutura FirstReach para as carteiras móveis M-Pesa (Vodacom), e-Mola (Movitel) e mKesh (Tmcel).",
      "Durante o checkout, após indicar o ID ou utilizador do jogo e o número de telemóvel pagador, é enviada uma notificação Push USSD para confirmar a transacção com o seu PIN pessoal no telemóvel.",
      "Após a confirmação bem-sucedida do pagamento pelo operador móvel, a entrega digital da recarga ou produto é processada normalmente entre 5 a 30 minutos.",
      "O utilizador é responsável por verificar correctamente o ID de jogador ou utilizador antes de confirmar o pagamento. Entregas creditadas com sucesso no ID indicado pelo comprador não podem ser revertidas.",
    ],
  },
  {
    id: "reembolsos",
    title: "5. Cancelamentos, falhas e reembolsos",
    paragraphs: [
      "Transacções Push USSD canceladas pelo utilizador, expiradas ou com saldo insuficiente não são cobradas e encerram automaticamente.",
      "Caso um pagamento seja debitado com sucesso e ocorra indisponibilidade ou falha técnica do nosso lado na entrega do produto digital, a AlphaGamer garante a correcção da entrega ou o reembolso integral para a carteira móvel de origem no prazo máximo de 7 dias úteis.",
    ],
  },
  {
    id: "venda-contas",
    title: "6. Venda e negociação de contas de jogos",
    paragraphs: [
      "Quem anuncia ou vende uma conta através da AlphaGamer declara ser o seu legítimo titular e garante que a conta não provém de fraude ou restrições da plataforma de origem.",
      "O valor acordado em negociações mediadas só é libertado ao vendedor depois de confirmada a transferência segura das credenciais para o comprador.",
    ],
  },
  {
    id: "comunidade",
    title: "7. Conduta na comunidade e avaliações",
    paragraphs: [
      "É proibido publicar spam, insultos, esquemas enganosos ou publicidade não autorizada no grupo da comunidade ou nas avaliações. A equipa de moderação pode restringir ou remover conteúdos que violem estas regras.",
    ],
  },
  {
    id: "contacto",
    title: "8. Contacto e lei aplicável",
    paragraphs: [
      "Estes Termos regem-se pela legislação da República de Moçambique.",
      "Suporte e questões legais: suporte@alphagamer.co.mz · WhatsApp: +258 86 678 9512 · https://www.alphagamer.online.",
    ],
  },
];

function TermsPage() {
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell activeNav="/" cartCount={cartCount} onOpenCart={() => setCartOpen(true)}>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">
              Condições de Serviço · alphagamer.online
            </p>
            <h1 className="mt-1 text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Termos de Uso
            </h1>
            <p className="mt-1 text-sm font-medium text-white/85">
              Regras de utilização, compras, pagamentos móveis Push USSD e entrega de recargas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/privacidade"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Política de Privacidade</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Voltar à loja</span>
            </Link>
          </div>
        </div>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-14 pt-6 sm:px-6 md:rounded-t-[32px] md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-3xl border border-amber-200 bg-amber-50/90 p-5 sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-700">
              Identidade da plataforma
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              A <strong>AlphaGamer (alphagamer.online)</strong> é uma startup moçambicana
              independente, sediada em Maputo. Não possui qualquer ligação, parceria ou afiliação
              com a empresa portuguesa Alpha Gamer (alpha-gamer.com).
            </p>
          </div>

          <nav
            aria-label="Sumário dos Termos de Uso"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              Índice do documento
            </h2>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="font-medium text-slate-600 transition-colors hover:text-[#5A67F5]"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-5">
            {SECTIONS.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-7"
              >
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {section.title}
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  {section.items && (
                    <ul className="mt-3 space-y-2.5">
                      {section.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-[#5A67F5]"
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

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 text-xs text-slate-500 sm:px-7">
            <div>
              <p className="font-semibold text-slate-800">
                Última actualização: 27 de Dezembro de 2026
              </p>
              <p className="mt-0.5">
                AlphaGamer · https://www.alphagamer.online · Maputo, Moçambique
              </p>
            </div>
            <Link
              to="/privacidade"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5A67F5] px-3.5 py-2 font-semibold text-white hover:bg-[#4956E4]"
            >
              <span>Ler Política de Privacidade</span>
              <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <CartDialog
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClear={clearCart}
      />
    </div>
  );
}
