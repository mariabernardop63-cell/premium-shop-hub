import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronRight,
  Gift,
  Headphones,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Swords,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { useState } from "react";
import logoAsset from "@/assets/alphagamer-logo.png.asset.json";
import gamersAsset from "@/assets/gamers-home.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlphaGamer — Recargas, Gift Cards e Contas FF" },
      { name: "description", content: "Compre recargas e gift cards, encontre contas de jogos e participe em torneios na AlphaGamer." },
      { property: "og:title", content: "AlphaGamer — O teu universo gamer" },
      { property: "og:description", content: "Produtos digitais, compra e venda segura de contas e torneios gratuitos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Storefront,
});

const categories = [
  { icon: Smartphone, label: "Recargas", detail: "celular, jogos e streaming" },
  { icon: Gift, label: "Gift Cards", detail: "Steam, PSN e Xbox" },
  { icon: Zap, label: "Contas FF", detail: "nível, skins e rank" },
  { icon: Swords, label: "Outros", detail: "créditos e assinaturas" },
];

const products = [
  { type: "Recarga", eta: "1m42s", name: "Recarga Celular", detail: "qualquer operadora · R$ 10 a 50", price: "R$ 10,00" },
  { type: "Gift Card", eta: "2m10s", name: "Steam R$ 50", detail: "código digital · Brasil", price: "R$ 49,90" },
  { type: "Conta FF", eta: "3m05s", name: "Conta nível 80", detail: "rank Heroico · 12 skins", price: "R$ 149,90" },
  { type: "Gift Card", eta: "1m58s", name: "PSN R$ 100", detail: "PlayStation Store · BR", price: "R$ 104,90" },
  { type: "Recarga", eta: "1m30s", name: "Robux 800", detail: "Roblox · automático", price: "R$ 89,90" },
  { type: "Conta FF", eta: "2m40s", name: "Conta nível 60", detail: "rank Mestre · 8 skins", price: "R$ 89,90" },
];

function Brand() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <img src={logoAsset.url} alt="Símbolo AlphaGamer" className="size-10 shrink-0 rounded-md object-cover" />
      <span className="flex flex-col font-display text-[15px] font-bold uppercase leading-[0.9] sm:block sm:text-lg">
        <span>Alpha</span><span className="text-primary">Gamer</span>
      </span>
    </span>
  );
}

function Storefront() {
  const [chatOpen, setChatOpen] = useState(false);
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="min-h-screen bg-background font-body text-foreground antialiased">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <button onClick={() => scrollTo("inicio")} aria-label="Voltar ao início"><Brand /></button>
          <nav className="ml-5 hidden items-center gap-1 md:flex" aria-label="Navegação principal">
            <button onClick={() => scrollTo("inicio")} className="rounded-md bg-surface-2 px-3 py-2 text-sm">Loja</button>
            <button onClick={() => scrollTo("categorias")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Categorias</button>
            <button onClick={() => scrollTo("vender")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Vender conta</button>
            <button onClick={() => scrollTo("torneios")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Torneios</button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button className="grid size-10 place-items-center rounded-md border border-border bg-surface font-display text-lg font-bold transition-colors hover:bg-surface-2" aria-label="Continuar com Google" title="Continuar com Google">G</button>
            <button onClick={() => scrollTo("produtos")} className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Começar</button>
          </div>
        </div>
      </header>

      <main>
        <section id="inicio" className="relative isolate flex min-h-[620px] scroll-mt-16 items-end overflow-hidden sm:min-h-[680px]">
          <img src={gamersAsset.url} alt="Dois amigos a jogar videojogos" className="absolute inset-0 -z-20 size-full object-cover object-center" />
          <div className="absolute inset-0 -z-10 bg-hero-overlay" />
          <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-20">
            <div className="animate-rise max-w-3xl">
              <p className="mb-4 font-mono text-xs uppercase tracking-widest text-accent">Produtos digitais · entrega rápida</p>
              <h1 className="text-balance font-display text-4xl font-bold leading-[1.02] sm:text-5xl lg:text-7xl">O teu universo gamer começa na <span className="text-primary">AlphaGamer.</span></h1>
              <p className="mt-5 max-w-[48ch] text-base text-hero-muted sm:text-lg">Recargas, gift cards e contas de Free Fire com compra protegida e suporte que responde de verdade.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => scrollTo("produtos")} className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Ver ofertas <ArrowRight size={17} /></button>
                <button onClick={() => setChatOpen(true)} className="rounded-md border border-hero-border bg-hero-surface px-5 py-3 text-sm font-medium backdrop-blur transition-colors hover:bg-surface-2">Falar no chat</button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-hero-muted"><span>Compra protegida</span><span>Atendimento online</span><span>Entrega digital</span></div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <section id="categorias" className="scroll-mt-20 py-10">
            <div className="mb-5 flex items-baseline justify-between"><h2 className="font-display text-2xl font-semibold">Categorias</h2><button onClick={() => scrollTo("produtos")} className="font-mono text-xs text-muted-foreground hover:text-foreground">ver tudo →</button></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map(({ icon: Icon, label, detail }) => <button key={label} onClick={() => scrollTo("produtos")} className="rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-primary/60"><Icon className="size-9 rounded-md bg-surface-2 p-2 text-accent" /><p className="mt-3 text-sm font-medium">{label}</p><p className="font-mono text-[11px] text-muted-foreground">{detail}</p></button>)}</div>
          </section>

          <section id="produtos" className="scroll-mt-20 py-8">
            <div className="mb-5 flex items-baseline justify-between"><h2 className="font-display text-2xl font-semibold">Mais vendidos</h2><span className="font-mono text-xs text-muted-foreground">estoque atualizado</span></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <article key={product.name} className="rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/60"><div className="flex items-center justify-between"><span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{product.type}</span><span className="font-mono text-[11px] text-accent">{product.eta}</span></div><h3 className="mt-3 font-display text-lg font-semibold">{product.name}</h3><p className="font-mono text-xs text-muted-foreground">{product.detail}</p><div className="mt-5 flex items-end justify-between gap-3"><p className="font-display text-2xl font-bold">{product.price}</p><button className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">Comprar</button></div></article>)}</div>
          </section>
        </div>

        <section id="vender" className="mt-8 scroll-mt-16 border-y border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
            <div><p className="font-mono text-xs uppercase tracking-widest text-accent">Venda sem complicações</p><h2 className="mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl">A tua conta pode valer mais do que imaginas.</h2><p className="mt-4 max-w-2xl text-muted-foreground">Venda a tua conta de Free Fire ou de outro jogo com a AlphaGamer. Fazemos a avaliação, encontramos compradores e acompanhamos a negociação para reduzir burlas e tornar cada etapa mais segura.</p><button onClick={() => setChatOpen(true)} className="mt-7 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Quero vender a minha conta <ArrowRight size={17} /></button></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1"><div className="rounded-lg border border-border bg-background p-5"><ShieldCheck className="size-6 text-accent"/><h3 className="mt-3 font-display text-lg font-semibold">Negociação protegida</h3><p className="mt-1 text-sm text-muted-foreground">Acompanhamento para comprador e vendedor evitarem pagamentos e acessos arriscados.</p></div><div className="rounded-lg border border-border bg-background p-5"><Zap className="size-6 text-accent"/><h3 className="mt-3 font-display text-lg font-semibold">Venda mais rápida</h3><p className="mt-1 text-sm text-muted-foreground">A tua conta é apresentada a uma comunidade que já procura ativos de jogos.</p></div></div>
          </div>
        </section>

        <section id="torneios" className="scroll-mt-16">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
            <div className="flex min-h-56 items-center justify-center rounded-lg border border-border bg-surface"><Trophy className="size-24 text-primary" strokeWidth={1.2} /></div>
            <div><p className="font-mono text-xs uppercase tracking-widest text-accent">Compete. Joga. Ganha.</p><h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Torneios grátis, prémios reais.</h2><p className="mt-4 text-muted-foreground">Entra nos campeonatos da AlphaGamer, conhece outros jogadores e disputa prémios sem pagar inscrição. Há vários torneios para diferentes jogos e níveis.</p><button onClick={() => setChatOpen(true)} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary">Saber dos próximos torneios <ChevronRight size={17}/></button></div>
          </div>
        </section>

        <section id="sobre" className="border-t border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6"><p className="font-mono text-xs uppercase tracking-widest text-accent">Sobre a AlphaGamer</p><div className="mt-3 grid gap-6 lg:grid-cols-2"><h2 className="font-display text-3xl font-bold sm:text-4xl">Uma plataforma moçambicana feita para gamers.</h2><div className="space-y-4 text-muted-foreground"><p>A AlphaGamer é uma plataforma registada no mercado moçambicano, criada para tornar a compra, venda e participação no universo gamer mais segura e acessível.</p><p>Foi fundada por Thiago Helio, empresário moçambicano ligado a várias empresas e com reputação no setor. A nossa prioridade é construir relações de confiança com cada jogador.</p></div></div></div>
        </section>
      </main>

      <footer className="border-t border-border"><div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6"><Brand/><p className="font-mono text-xs text-muted-foreground">© 2026 AlphaGamer · Moçambique</p><button onClick={() => setChatOpen(true)} className="font-mono text-xs text-muted-foreground hover:text-foreground">Suporte</button></div></footer>

      {chatOpen && <aside className="fixed bottom-20 right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-lg border border-border bg-surface shadow-2xl"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border p-4"><div className="min-w-0"><p className="truncate font-display font-semibold">Suporte AlphaGamer</p><p className="font-mono text-[11px] text-accent">● online agora</p></div><button onClick={() => setChatOpen(false)} className="grid size-9 place-items-center rounded-md hover:bg-surface-2" aria-label="Fechar chat"><X size={18}/></button></div><div className="space-y-3 p-4"><p className="max-w-[85%] rounded-lg bg-surface-2 px-3 py-2 text-sm">Olá! Como podemos ajudar?</p><div className="flex gap-2"><input aria-label="Mensagem" placeholder="Digite a sua mensagem..." className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"/><button className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground" aria-label="Enviar mensagem"><ChevronRight size={18}/></button></div></div></aside>}
      <button onClick={() => setChatOpen(!chatOpen)} className="fixed bottom-5 right-4 z-50 inline-flex items-center gap-2.5 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:-translate-y-0.5"><MessageCircle size={17}/><span className="hidden sm:inline">Falar no chat</span></button>
    </div>
  );
}