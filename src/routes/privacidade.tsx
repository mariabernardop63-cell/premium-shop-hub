import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, FileText, Lock, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — AlphaGamer" },
      {
        name: "description",
        content:
          "Política de Privacidade da AlphaGamer (alphagamer.online): tratamento de dados pessoais, Google OAuth, pagamentos móveis e eliminação de conta.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/privacidade` }],
  }),
  component: PrivacyPage,
});

const SECTIONS: {
  id: string;
  title: string;
  paragraphs: string[];
  items?: string[];
}[] = [
  {
    id: "identidade",
    title: "1. Identidade e âmbito",
    paragraphs: [
      "A presente Política de Privacidade aplica-se à plataforma AlphaGamer, disponível em https://www.alphagamer.online (e https://alphagamer.online), gerida pela AlphaGamer — startup moçambicana independente sediada em Maputo, Moçambique.",
      "Esclarecimento de marca: a AlphaGamer (alphagamer.online) é totalmente independente e não possui qualquer ligação, parceria, representação ou afiliação com a empresa portuguesa Alpha Gamer (alpha-gamer.com).",
      "Recolhemos apenas os dados estritamente necessários para autenticar utilizadores, processar compras digitais por telemóvel, entregar pedidos e prestar suporte.",
    ],
  },
  {
    id: "google-oauth",
    title: "2. Dados recebidos através do Google (Iniciar sessão com o Google)",
    paragraphs: [
      "Quando escolhe entrar ou criar conta utilizando o botão «Continuar com o Google» ou «Criar conta com o Google», a AlphaGamer solicita exclusivamente permissões básicas de identificação através do protocolo Google OAuth 2.0:",
    ],
    items: [
      "Escopos solicitados: openid, email e profile (dados públicos de perfil).",
      "Dados recebidos: identificador único da conta Google, nome completo, endereço de e-mail verificado e URL da fotografia de perfil.",
      "Finalidade exclusiva: criar ou autenticar a sua sessão na AlphaGamer, preencher o seu perfil de jogador, associar o histórico de compras e enviar confirmações relacionadas com os seus pedidos.",
      "Não solicitamos acesso ao Gmail, Google Drive, Contactos, Calendário nem a quaisquer outros dados privados dos serviços Google.",
      "Política de Uso Limitado (Google API Services User Data Policy): o uso e a transferência pela AlphaGamer de informações recebidas das APIs do Google cumprem integralmente a Google API Services User Data Policy, incluindo os requisitos de Limited Use (Uso Limitado). Os dados do Google nunca são vendidos, alugados ou utilizados para publicidade direcionada nem para treinar modelos de inteligência artificial.",
    ],
  },
  {
    id: "dados-gerais",
    title: "3. Outros dados que recolhemos diretamente",
    paragraphs: [
      "Além da autenticação, recolhemos apenas os dados que nos fornece ao utilizar a loja:",
    ],
    items: [
      "Registo por e-mail: nome, endereço de e-mail, número de WhatsApp obrigatório para suporte/entrega e palavra-passe guardada de forma cifrada (com verificação por código OTP).",
      "Dados de checkout e pagamento: identificador de jogador ou utilizador do jogo (ex.: ID Free Fire, Roblox, PUBG, eFootball) e o número de telemóvel indicado para receber a notificação Push USSD via M-Pesa, e-Mola ou mKesh.",
      "Comunicações: mensagens enviadas no chat de suporte da loja, negociações de contas (ACC) e mensagens publicadas no grupo da comunidade.",
      "Preferências locais: itens guardados no carrinho e estado de sessão no navegador.",
    ],
  },
  {
    id: "partilha",
    title: "4. Partilha com prestadores de serviço essenciais",
    paragraphs: [
      "Não vendemos, não alugamos e não partilhamos os seus dados pessoais com redes de anúncios ou corretores de dados.",
      "Para operar a plataforma, apenas transmitimos os dados mínimos indispensáveis aos seguintes prestadores técnicos:",
    ],
    items: [
      "Supabase (infraestrutura de base de dados e autenticação, incluindo o processamento seguro da sessão Google OAuth).",
      "FirstReach e operadoras móveis locais (M-Pesa / Vodacom, e-Mola / Movitel e mKesh / Tmcel) exclusivamente para iniciar e confirmar pagamentos Push USSD solicitados pelo próprio utilizador.",
      "Resend para envio de e-mails transacionais de verificação OTP e recuperação de palavra-passe.",
      "Autoridades competentes, apenas quando exista obrigação legal válida em Moçambique.",
    ],
  },
  {
    id: "seguranca",
    title: "5. Armazenamento e segurança",
    paragraphs: [
      "Todas as ligações ao domínio www.alphagamer.online são protegidas por encriptação HTTPS/TLS em trânsito. Palavras-passe e chaves administrativas são armazenadas exclusivamente através de funções criptográficas seguras (hash com sal aleatório) e nunca em texto claro.",
      "As permissões de acesso à base de dados garantem que cada utilizador acede apenas aos seus próprios dados de perfil e histórico de pedidos.",
    ],
  },
  {
    id: "retencao-eliminacao",
    title: "6. Retenção, revogação e eliminação de dados",
    paragraphs: [
      "Mantemos os dados da sua conta enquanto esta permanecer ativa. Registos de transações pagas podem ser conservados pelo prazo legalmente exigido para fins contabilísticos, prevenção de fraude e garantia de entrega.",
      "Podes revogar o acesso da AlphaGamer à tua conta Google a qualquer momento nas definições de segurança da tua Conta Google (myaccount.google.com/permissions).",
      "Podes solicitar a eliminação completa da tua conta e dos teus dados pessoais enviando pedido para suporte@alphagamer.co.mz ou através do chat oficial da loja — processamos o pedido em até 7 dias úteis.",
    ],
  },
  {
    id: "cookies",
    title: "7. Cookies e armazenamento local",
    paragraphs: [
      "Utilizamos apenas cookies e armazenamento local estritamente necessários para manter a sessão autenticada, preservar os itens do carrinho e proteger fluxos de autenticação (CSRF / PKCE).",
      "Não utilizamos cookies de rastreamento publicitário de terceiros.",
    ],
  },
  {
    id: "contacto",
    title: "8. Contacto do responsável pelos dados",
    paragraphs: [
      "Responsável pelo tratamento: Equipa AlphaGamer (alphagamer.online), Maputo, Moçambique.",
      "E-mail de contacto e privacidade: suporte@alphagamer.co.mz · WhatsApp oficial: +258 86 678 9512.",
    ],
  },
];

function PrivacyPage() {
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
              Transparência &amp; Protecção de Dados · alphagamer.online
            </p>
            <h1 className="mt-1 text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Política de Privacidade
            </h1>
            <p className="mt-1 text-sm font-medium text-white/85">
              Como a AlphaGamer recolhe, utiliza e protege os dados da sua conta e do Google OAuth.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/termos"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <FileText size={14} aria-hidden="true" />
              <span>Termos de Uso</span>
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
          <div className="grid gap-3 rounded-3xl border border-[#5A67F5]/20 bg-white p-5 shadow-[0_8px_24px_rgba(24,35,89,0.05)] sm:grid-cols-2 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#5A67F5]/10 text-[#5A67F5]">
                <ShieldCheck size={19} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">Conformidade Google OAuth</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Apenas pedimos <span className="font-semibold">nome, e-mail e foto</span> para
                  autenticar a sua conta na AlphaGamer, em conformidade com a política Google
                  Limited Use.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <Lock size={19} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">Controlo total e eliminação</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Nunca vendemos dados a terceiros. Pode pedir a remoção da sua conta em{" "}
                  <a
                    href="mailto:suporte@alphagamer.co.mz"
                    className="font-semibold text-[#5A67F5] underline"
                  >
                    suporte@alphagamer.co.mz
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>

          <nav
            aria-label="Sumário da Política de Privacidade"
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
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="mailto:suporte@alphagamer.co.mz"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Mail size={14} aria-hidden="true" />
                <span>suporte@alphagamer.co.mz</span>
              </a>
              <Link
                to="/termos"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5A67F5] px-3.5 py-2 font-semibold text-white hover:bg-[#4956E4]"
              >
                <span>Ler Termos de Uso</span>
                <ExternalLink size={13} aria-hidden="true" />
              </Link>
            </div>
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
