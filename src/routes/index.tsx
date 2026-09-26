import { createFileRoute } from "@tanstack/react-router";
import { ChevronRight, Gift, Headphones, Menu, MessageCircle, ShieldCheck, Smartphone, X, Zap } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Volta Digital — Recargas, Gift Cards e Contas FF" },
      { name: "description", content: "Recargas, gift cards e contas de Free Fire com entrega rápida, pagamento seguro e suporte online." },
      { property: "og:title", content: "Volta Digital — Produtos digitais na hora" },
      { property: "og:description", content: "Compre recargas, gift cards e contas FF com rapidez e segurança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Storefront,
});

const categories = [
  { icon: Smartphone, label: "Recargas", detail: "celular, game, streaming", tone: "text-primary" },
  { icon: Gift, label: "Gift Cards", detail: "Steam, PSN, Xbox", tone: "text-accent" },
  { icon: Zap, label: "Contas FF", detail: "nível, skins, rank", tone: "text-primary" },
  { icon: ChevronRight, label: "Outros", detail: "créditos, assinaturas", tone: "text-accent" },
];

const products = [
  { type: "Recarga", eta: "1m42s", name: "Recarga Celular", detail: "qualquer operadora · R$ 10 a 50", price: "R$ 10,00" },
  { type: "Gift Card", eta: "2m10s", name: "Steam R$ 50", detail: "código digital · Brasil", price: "R$ 49,90" },
  { type: "Conta FF", eta: "3m05s", name: "Conta nível 80", detail: "rank Heroico · 12 skins", price: "R$ 149,90" },
  { type: "Gift Card", eta: "1m58s", name: "PSN R$ 100", detail: "PlayStation Store · BR", price: "R$ 104,90" },
  { type: "Recarga", eta: "1m30s", name: "Robux 800", detail: "Roblox · automático", price: "R$ 89,90" },
  { type: "Conta FF", eta: "2m40s", name: "Conta nível 60", detail: "rank Mestre · 8 skins", price: "R$ 89,90" },
];

function Storefront() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-background font-body text-foreground antialiased">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:flex sm:px-6">
          <button onClick={() => scrollTo("inicio")} className="flex min-w-0 items-center gap-2.5" aria-label="Voltar ao início">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary font-display text-sm font-bold text-primary-foreground">V</span>
            <span className="truncate font-display text-lg font-bold">VOLTA<span className="text-primary">.</span></span>
          </button>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Navegação principal">
            <button onClick={() => scrollTo("inicio")} className="rounded-md bg-surface-2 px-3 py-2 text-sm">Loja</button>
            <button onClick={() => scrollTo("categorias")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Recargas</button>
            <button onClick={() => scrollTo("produtos")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Gift Cards</button>
            <button onClick={() => scrollTo("produtos")} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Contas FF</button>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-2 px-3 py-2 font-mono text-xs text-muted-foreground sm:inline-flex"><span className="size-2 rounded-full bg-accent" /> Online</span>
            <button onClick={() => scrollTo("produtos")} className="rounded-md bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Comprar</button>
            <button onClick={() => setMenuOpen(!menuOpen)} className="grid size-9 place-items-center rounded-md border border-border md:hidden" aria-label="Abrir menu">{menuOpen ? <X size={18} /> : <Menu size={18} />}</button>
          </div>
        </div>
        {menuOpen && <nav className="grid border-t border-border bg-surface px-4 py-3 md:hidden">
          {['inicio','categorias','produtos'].map((id) => <button key={id} onClick={() => scrollTo(id)} className="border-b border-border px-2 py-3 text-left text-sm capitalize last:border-0">{id === 'inicio' ? 'Loja' : id}</button>)}
        </nav>}
      </header>

      <main id="inicio" className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="grid items-center gap-10 py-12 lg:grid-cols-12 lg:py-16">
          <div className="animate-rise lg:col-span-7">
            <p className="mb-4 font-mono text-xs uppercase tracking-widest text-accent">(a) Oferta do dia</p>
            <h1 className="max-w-3xl text-balance font-display text-4xl font-bold leading-[1.02] sm:text-5xl lg:text-6xl">Recarga, gift card e conta de Free Fire <span className="text-primary">na hora</span>.</h1>
            <p className="mt-5 max-w-[46ch] text-base text-muted-foreground sm:text-lg">Entrega digital rápida, pagamento seguro e suporte por chat que responde de verdade.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => scrollTo("produtos")} className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Ver ofertas</button>
              <button onClick={() => setChatOpen(true)} className="rounded-md border border-border px-5 py-3 text-sm font-medium transition-colors hover:bg-surface-2">Falar no chat</button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground"><span>Compra protegida</span><span>Atendimento online</span><span>Entrega digital</span></div>
          </div>
          <div className="animate-rise lg:col-span-5 [animation-delay:120ms]">
            <article className="relative rounded-xl border border-border bg-surface p-5">
              <span className="absolute -top-3 left-5 rounded bg-primary px-2.5 py-1 font-mono text-[11px] uppercase tracking-widest text-primary-foreground">Oferta especial</span>
              <div className="flex items-center gap-3 pt-1"><span className="grid size-11 place-items-center rounded-md bg-surface-2 font-display font-bold text-accent">FF</span><div><h2 className="font-display text-lg font-semibold">Diamantes 1.000</h2><p className="font-mono text-xs text-muted-foreground">Free Fire · entrega digital</p></div></div>
              <div className="mt-5 flex items-end justify-between gap-4"><div><p className="font-mono text-xs text-muted-foreground line-through">R$ 99,90</p><p className="font-display text-3xl font-bold">R$ 69,90</p></div><button className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Comprar</button></div>
              <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 font-mono text-[11px] text-muted-foreground"><span className="size-1.5 rounded-full bg-accent" /> Disponível agora</div>
            </article>
          </div>
        </section>

        <section id="categorias" className="scroll-mt-20 py-6">
          <div className="mb-4 flex items-baseline justify-between"><h2 className="font-display text-xl font-semibold">Categorias</h2><button onClick={() => scrollTo("produtos")} className="font-mono text-xs text-muted-foreground hover:text-foreground">ver tudo →</button></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map(({icon: Icon,label,detail,tone}) => <button key={label} onClick={() => scrollTo("produtos")} className="rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-primary/50"><Icon className={`size-9 rounded-md bg-surface-2 p-2 ${tone}`} /><p className="mt-3 text-sm font-medium">{label}</p><p className="font-mono text-[11px] text-muted-foreground">{detail}</p></button>)}</div>
        </section>

        <section id="produtos" className="scroll-mt-20 py-8">
          <div className="mb-4 flex items-baseline justify-between"><h2 className="font-display text-xl font-semibold">Mais vendidos</h2><span className="font-mono text-xs text-muted-foreground">estoque atualizado</span></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <article key={product.name} className="rounded-xl border border-border bg-surface p-5 transition-colors hover:border-primary/50"><div className="flex items-center justify-between"><span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{product.type}</span><span className="font-mono text-[11px] text-accent">{product.eta}</span></div><h3 className="mt-3 font-display text-lg font-semibold">{product.name}</h3><p className="font-mono text-xs text-muted-foreground">{product.detail}</p><div className="mt-5 flex items-end justify-between gap-3"><p className="font-display text-2xl font-bold">{product.price}</p><button className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">Comprar</button></div></article>)}</div>
        </section>

        <section className="py-6"><div className="grid divide-y divide-border rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">{[
          {icon: Zap,k:'Entrega',t:'Digital e rápida',d:'Código ou recarga direto para você.'},
          {icon: ShieldCheck,k:'Pagamento',t:'PIX, cartão e boleto',d:'Ambiente protegido para sua compra.'},
          {icon: Headphones,k:'Suporte',t:'Atendimento humano',d:'Equipe pronta para tirar suas dúvidas.'},
        ].map(({icon:Icon,k,t,d}) => <div key={k} className="p-5"><Icon className="size-5 text-accent"/><p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-accent">{k}</p><p className="mt-2 font-display text-lg font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div>)}</div></section>
      </main>

      <footer className="mt-6 border-t border-border"><div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6"><div className="flex items-center gap-2.5"><span className="grid size-7 place-items-center rounded-md bg-primary font-display text-xs font-bold text-primary-foreground">V</span><span className="font-display font-bold">VOLTA<span className="text-primary">.</span></span></div><p className="font-mono text-xs text-muted-foreground">© 2026 Volta Digital · Loja de produtos digitais</p><button onClick={() => setChatOpen(true)} className="font-mono text-xs text-muted-foreground hover:text-foreground">Suporte</button></div></footer>

      {chatOpen && <aside className="fixed bottom-20 right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border bg-surface shadow-2xl"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border p-4"><div className="min-w-0"><p className="truncate font-display font-semibold">Suporte Volta</p><p className="font-mono text-[11px] text-accent">● online agora</p></div><button onClick={() => setChatOpen(false)} className="grid size-9 place-items-center rounded-md hover:bg-surface-2" aria-label="Fechar chat"><X size={18}/></button></div><div className="space-y-3 p-4"><p className="max-w-[85%] rounded-lg bg-surface-2 px-3 py-2 text-sm">Olá! Como podemos ajudar com sua compra?</p><div className="flex gap-2"><input aria-label="Mensagem" placeholder="Digite sua mensagem..." className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"/><button className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground" aria-label="Enviar mensagem"><ChevronRight size={18}/></button></div></div></aside>}
      <button onClick={() => setChatOpen(!chatOpen)} className="fixed bottom-5 right-4 z-50 inline-flex items-center gap-2.5 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:-translate-y-0.5"><MessageCircle size={17}/><span className="hidden sm:inline">Falar no chat</span></button>
    </div>
  );
}