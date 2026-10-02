import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — AlphaGamer" },
      {
        name: "description",
        content: "Como a AlphaGamer recolhe, usa e protege os teus dados pessoais em Moçambique.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/privacidade` }],
  }),
  component: PrivacyPage,
});

const SECTIONS: { id: string; title: string; paragraphs: string[]; items?: string[] }[] = [
  {
    id: "intro",
    title: "1. Compromisso com a tua privacidade",
    paragraphs: [
      "A AlphaGamer respeita a tua privacidade e só recolhe os dados necessários para processar pedidos, entregar produtos e prestar suporte.",
      "Esta política explica que dados recolhemos, para que os usamos e que controlos tens sobre eles, ao abrigo da lei moçambicana de protecção de dados. Não vendemos os teus dados e não os usamos para publicidade de terceiros.",
      "Quem trata dos teus dados é a AlphaGamer, startup moçambicana sediada em Maputo (alphagamer.online) — uma plataforma independente, sem qualquer ligação, parceria ou afiliação com a marca portuguesa Alpha Gamer (alpha-gamer.com).",
    ],
  },
  {
    id: "dados",
    title: "2. Dados que recolhemos",
    paragraphs: ["Recolhemos apenas o essencial para o funcionamento da loja:"],
    items: [
      "Dados de conta: nome, email e password (guardada de forma cifrada).",
      "Dados de contacto: telefone, quando o indicas no perfil, no checkout ou no suporte.",
      "Foto de perfil: apenas se a carregares voluntariamente; sem foto, mostramos apenas as iniciais do teu nome.",
      "Dados de pedidos: produtos comprados, valores, estado, data e comprovativos de pagamento que envias para confirmação.",
      "Dados de mensagens: conteúdo do chat de suporte e das mensagens que escreves no grupo da comunidade, para te conseguirmos ajudar e moderar os canais.",
      "Avaliações e curtidas: o nome (e foto, se tiveres) que aparecem ao lado das tuas avaliações de produto e as curtidas que dás em produtos e contas.",
    ],
  },
  {
    id: "uso",
    title: "3. Como usamos os teus dados",
    paragraphs: ["Utilizamos os dados para:"],
    items: [
      "Criar e validar a tua conta (registo e login por código OTP).",
      "Processar pagamentos por M-Pesa e e-Mola e entregar os produtos.",
      "Enviar confirmações de pedido e actualizar o estado da encomenda.",
      "Prestar suporte ao cliente e resolver problemas.",
      "Publicar as avaliações e contagens de curtidas que os clientes fazem na loja.",
      "Cumprir obrigações legais e prevenir fraude (ex.: confirmar comprovativos antes de entregar).",
    ],
  },
  {
    id: "partilha",
    title: "4. Com quem partilhamos",
    paragraphs: [
      "Não vendemos nem alugamos os teus dados pessoais a terceiros.",
      "Partilhamos apenas o estritamente necessário com: o processador de pagamentos (M-Pesa/e-Mola), o prestador de alojamento e autenticação (Supabase) e os serviços de entrega quando compras telemóveis.",
      "O teu nome e foto de perfil são visíveis publicamente ao lado das tuas avaliações e mensagens do grupo — é assim que a comunidade sabe quem escreve.",
      "Podemos divulgar dados se exigido por autoridade competente, nos termos da lei.",
    ],
  },
  {
    id: "seguranca",
    title: "5. Segurança",
    paragraphs: [
      "As passwords são armazenadas de forma cifrada e nunca em texto plano. O acesso à conta é protegido por código OTP enviado ao teu email.",
      "As ligações ao site usam encriptação TLS/HTTPS e cada pessoa só consegue ver os seus próprios dados, mesmo dentro da mesma loja.",
      "As imagens de perfil usadas nas avaliações não podem ser descarregadas directamente pelo site (bloqueio de arrastar e menu de contexto).",
      "Ainda assim, nenhum sistema é 100% seguro — usa uma password única e não partilhes o teu código de verificação.",
    ],
  },
  {
    id: "direitos",
    title: "6. Os teus direitos",
    paragraphs: ["Podes, a qualquer momento:"],
    items: [
      "Consultar os dados associados à tua conta (nome, email, histórico de pedidos).",
      "Corrigir o teu nome, telefone ou foto de perfil, directamente no ecrã de perfil.",
      "Remover uma avaliação que tenhas feito (contactando o suporte).",
      "Pedir a eliminação da tua conta e dos dados associados.",
      "Pedir esclarecimentos sobre o uso dos teus dados.",
    ],
  },
  {
    id: "cookies",
    title: "7. Cookies e armazenamento local",
    paragraphs: [
      "Usamos apenas o armazenamento necessário para manter a sessão iniciada no teu dispositivo, para o funcionamento do site e para lembrar, durante o dia, que já viste a campanha promocional.",
      "Não usamos cookies de publicidade nem de perfilagem de terceiros.",
    ],
  },
  {
    id: "retencao",
    title: "8. Conservação de dados",
    paragraphs: [
      "Guardamos os dados de pedidos pelo tempo necessário para garantir histórico de compras e cumprir obrigações fiscais e legais.",
      "Apagamos contas e dados associados mediante pedido, excepto os que a lei nos obrigue a conservar.",
      "Os registos de suporte são mantidos enquanto forem necessários para resolver o caso e melhorar o serviço.",
    ],
  },
  {
    id: "contacto-privacidade",
    title: "9. Contacto",
    paragraphs: [
      "Para pedidos relacionados com dados pessoais, escreve para suporte@alphagamer.co.mz ou usa o chat da loja. Respondemos no prazo máximo de 7 dias úteis.",
      "Se considerares que os teus dados estão a ser tratados de forma incorrecta, tens o direito de reclamar junto da autoridade competente de protecção de dados em Moçambique.",
    ],
  },
];

function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="font-mono text-xs uppercase tracking-widest text-accent">Legal</p>
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Política de Privacidade</h1>
      <p className="mt-4 max-w-[70ch] text-muted-foreground">
        Explicamos de forma simples que dados recolhemos na AlphaGamer, para que servem e como podes
        controlá-los.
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
        Última actualização: 1 de Outubro de 2026 · AlphaGamer, Moçambique
      </p>
    </div>
  );
}
