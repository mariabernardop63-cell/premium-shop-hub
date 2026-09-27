import type { ReactNode } from "react";

const shimmer = "ag-shimmer rounded-md";

function Container({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {children}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <Container>
      <div className={`${shimmer} h-3 w-28`} />
      <div className={`${shimmer} mt-5 h-12 w-full max-w-xl`} />
      <div className={`${shimmer} mt-3 h-12 w-full max-w-md`} />
      <div className={`${shimmer} mt-5 h-4 w-full max-w-lg`} />
      <div className="mt-7 flex gap-3">
        <div className={`${shimmer} h-11 w-40`} />
        <div className={`${shimmer} h-11 w-32`} />
      </div>
      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-24`} />
        ))}
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-44`} />
        ))}
      </div>
    </Container>
  );
}

function ExploreSkeleton() {
  return (
    <Container>
      <div className={`${shimmer} h-3 w-32`} />
      <div className={`${shimmer} mt-4 h-9 w-72 max-w-full`} />
      <div className={`${shimmer} mt-5 h-11 w-full`} />
      <div className="mt-4 flex gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-9 w-24`} />
        ))}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-40`} />
        ))}
      </div>
    </Container>
  );
}

function AccountSkeleton() {
  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className={`${shimmer} h-3 w-14`} />
          <div className={`${shimmer} mt-3 h-9 w-72 max-w-full`} />
        </div>
        <div className="flex items-center gap-3">
          <div className={`${shimmer} h-4 w-32`} />
          <div className={`${shimmer} h-11 w-36`} />
        </div>
      </div>
      <div className="mt-6 rounded-xl border border-border bg-surface p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className={`${shimmer} h-9 w-32`} />
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-56`} />
        ))}
      </div>
    </Container>
  );
}

function ShopSkeleton() {
  return (
    <Container>
      <div className={`${shimmer} h-3 w-20`} />
      <div className={`${shimmer} mt-4 h-9 w-64 max-w-full`} />
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className={`${shimmer} h-52`} />
        ))}
      </div>
    </Container>
  );
}

function DetailSkeleton() {
  return (
    <Container>
      <div className={`${shimmer} h-4 w-40`} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
        <div className={`${shimmer} h-72 w-full`} />
        <div className="space-y-3">
          <div className={`${shimmer} h-8 w-3/4`} />
          <div className={`${shimmer} h-4 w-full`} />
          <div className={`${shimmer} h-4 w-5/6`} />
          <div className={`${shimmer} h-24 w-full`} />
          <div className={`${shimmer} h-11 w-full`} />
        </div>
      </div>
    </Container>
  );
}

function ArticleSkeleton() {
  return (
    <Container>
      <div className={`${shimmer} h-3 w-40`} />
      <div className={`${shimmer} mt-4 h-10 w-80 max-w-full`} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[220px_1fr]">
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className={`${shimmer} h-4 w-full`} />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className={`${shimmer} h-4 ${index % 3 === 2 ? "w-2/3" : "w-full"}`} />
          ))}
        </div>
      </div>
    </Container>
  );
}

/**
 * Esqueleto com a mesma estrutura da página que vai entrar: não é decoração,
 * é o substituto visual do conteúdo — e fica na tela até a rota terminar de
 * carregar (controlado por usePageTransition).
 */
export function RouteSkeleton({ pathname = "/" }: { pathname?: string }) {
  if (pathname.startsWith("/termos") || pathname.startsWith("/privacidade")) {
    return <ArticleSkeleton />;
  }
  if (/^\/loja\/.+/.test(pathname)) return <DetailSkeleton />;
  if (pathname.startsWith("/loja")) return <ShopSkeleton />;
  if (/^\/acc\/.+/.test(pathname)) return <DetailSkeleton />;
  if (pathname.startsWith("/acc")) return <AccountSkeleton />;
  if (pathname.startsWith("/explorar")) return <ExploreSkeleton />;
  return <HomeSkeleton />;
}
