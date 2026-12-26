import type { ReactNode } from "react";

const SHELL_CONTAINER = "mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12";

function LightPageShell({
  withSearch = true,
  children,
}: {
  withSearch?: boolean;
  children: ReactNode;
}) {
  return (
    <div aria-hidden="true" className="min-h-full bg-[#F6F7FC]">
      <div className="bg-gradient-to-br from-[#6170F8] via-[#5664EE] to-[#4754E0] pb-12 pt-5 md:pt-4">
        <div className={SHELL_CONTAINER}>
          <div className="mb-7 hidden items-center justify-between gap-8 border-b border-white/15 pb-4 md:flex">
            <div className="ag-shimmer-hero h-7 w-32 rounded-lg" />
            <div className="flex items-center gap-7">
              <div className="ag-shimmer-hero h-4 w-12 rounded" />
              <div className="ag-shimmer-hero h-4 w-12 rounded" />
              <div className="ag-shimmer-hero h-4 w-12 rounded" />
              <div className="ag-shimmer-hero h-4 w-20 rounded" />
            </div>
            <div className="ag-shimmer-hero h-10 w-28 rounded-xl" />
          </div>
          <div className="mb-4 flex items-center justify-between gap-4 md:hidden">
            <div className="ag-shimmer-hero h-7 w-32 rounded-lg" />
            <div className="ag-shimmer-hero h-9 w-24 rounded-full" />
          </div>

          <div className="ag-shimmer-hero h-8 w-64 max-w-full rounded-lg" />
          <div className="ag-shimmer-hero mt-2.5 h-4 w-72 max-w-full rounded-md" />
          {withSearch && <div className="mt-5 h-12 w-full rounded-2xl bg-white/95 shadow-sm" />}
        </div>
      </div>

      <div className="-mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-12 pt-6 md:rounded-t-[32px] md:pt-8">
        <div className={`${SHELL_CONTAINER} space-y-6`}>{children}</div>
      </div>
    </div>
  );
}

function CardRows({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_6px_22px_rgba(24,35,89,0.04)]"
        >
          <div className="flex items-start gap-3">
            <div className="ag-shimmer size-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2 pt-0.5">
              <div className="ag-shimmer h-4 w-4/5 rounded" />
              <div className="ag-shimmer h-3 w-1/2 rounded" />
              <div className="ag-shimmer h-3 w-20 rounded" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="ag-shimmer h-5 w-20 rounded" />
            <div className="flex items-center gap-2">
              <div className="ag-shimmer size-9 rounded-full" />
              <div className="ag-shimmer h-9 w-24 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <LightPageShell>
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col items-center gap-2 md:flex-row md:gap-3.5 md:rounded-2xl md:border md:border-slate-100 md:bg-white md:p-4 md:shadow-sm"
          >
            <div className="ag-shimmer size-14 shrink-0 rounded-[20px] md:size-12 md:rounded-2xl" />
            <div className="w-full space-y-1.5 md:flex-1">
              <div className="ag-shimmer mx-auto h-3.5 w-14 rounded md:mx-0 md:w-20" />
              <div className="ag-shimmer hidden h-3 w-28 rounded md:block" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="ag-shimmer h-5 w-44 rounded" />
          <div className="ag-shimmer h-4 w-16 rounded" />
        </div>
        <CardRows count={8} />
      </div>
    </LightPageShell>
  );
}

function JogosSkeleton() {
  return (
    <LightPageShell>
      <div className="flex items-center justify-between">
        <div className="ag-shimmer h-5 w-40 rounded" />
        <div className="ag-shimmer h-4 w-24 rounded" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 7 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm"
          >
            <div>
              <div className="ag-shimmer h-28 w-full rounded-xl" />
              <div className="ag-shimmer mt-3.5 h-4 w-36 rounded" />
              <div className="ag-shimmer mt-1.5 h-3 w-44 rounded" />
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
              <div className="ag-shimmer h-4 w-20 rounded" />
              <div className="ag-shimmer h-9 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </LightPageShell>
  );
}

function RecargasSkeleton() {
  return (
    <LightPageShell>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="ag-shimmer h-10 w-28 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="ag-shimmer h-5 w-44 rounded" />
        <div className="ag-shimmer h-4 w-20 rounded" />
      </div>
      <CardRows count={8} />
    </LightPageShell>
  );
}

function ShopHubSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="space-y-1.5">
        <div className="ag-shimmer h-5 w-48 rounded" />
        <div className="ag-shimmer h-3.5 w-72 max-w-full rounded" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex min-h-[240px] flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="ag-shimmer size-14 rounded-2xl" />
              <div className="ag-shimmer mt-5 h-5 w-32 rounded" />
              <div className="ag-shimmer mt-2 h-3.5 w-full rounded" />
              <div className="ag-shimmer mt-1.5 h-3.5 w-4/5 rounded" />
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="ag-shimmer h-3.5 w-20 rounded" />
              <div className="ag-shimmer h-9 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </LightPageShell>
  );
}

function DigitalStoreSkeleton() {
  return (
    <LightPageShell>
      <div className="flex flex-wrap items-center gap-2">
        <div className="ag-shimmer h-10 w-24 rounded-full" />
        <div className="ag-shimmer h-10 w-28 rounded-full" />
        <div className="ag-shimmer h-10 w-28 rounded-full" />
        <div className="ag-shimmer h-10 w-24 rounded-full" />
      </div>
      <div className="flex items-center justify-between">
        <div className="ag-shimmer h-5 w-40 rounded" />
        <div className="ag-shimmer h-4 w-20 rounded" />
      </div>
      <CardRows count={8} />
    </LightPageShell>
  );
}

function GanharSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr] lg:items-start">
        <div className="space-y-5 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="ag-shimmer h-6 w-48 rounded-full" />
          <div className="ag-shimmer h-8 w-3/4 rounded-lg" />
          <div className="ag-shimmer h-4 w-full rounded" />
          <div className="ag-shimmer h-4 w-5/6 rounded" />
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-2xl bg-[#F6F7FC] p-4">
                <div className="ag-shimmer size-9 rounded-xl" />
                <div className="ag-shimmer mt-3 h-4 w-24 rounded" />
                <div className="ag-shimmer mt-2 h-3 w-full rounded" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="ag-shimmer size-14 rounded-2xl" />
          <div className="ag-shimmer h-6 w-2/3 rounded" />
          <div className="ag-shimmer h-4 w-full rounded" />
          <div className="ag-shimmer h-12 w-full rounded-2xl" />
          <div className="ag-shimmer h-12 w-full rounded-2xl" />
        </div>
      </div>
    </LightPageShell>
  );
}

function ContaSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <div className="ag-shimmer size-12 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2.5">
              <div className="ag-shimmer h-5 w-64 max-w-full rounded" />
              <div className="ag-shimmer h-3.5 w-full rounded" />
              <div className="ag-shimmer h-3.5 w-4/5 rounded" />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <div className="ag-shimmer h-11 w-32 rounded-full" />
            <div className="ag-shimmer h-11 w-48 rounded-full" />
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-7">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="ag-shimmer size-9 shrink-0 rounded-xl" />
              <div className="ag-shimmer h-4 w-52 max-w-full rounded" />
            </div>
            <div className="ag-shimmer h-3.5 w-full rounded" />
            <div className="ag-shimmer h-3.5 w-5/6 rounded" />
            <div className="ag-shimmer h-3.5 w-2/3 rounded" />
          </div>
          <div className="ag-shimmer mt-5 h-4 w-48 rounded" />
        </section>
      </div>
    </LightPageShell>
  );
}

function AuthSplitSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="grid gap-6 lg:grid-cols-[1fr_500px] lg:items-start xl:gap-8">
        <aside className="hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-sm lg:flex lg:flex-col lg:gap-6">
          <div className="ag-shimmer h-6 w-28 rounded-full" />
          <div className="ag-shimmer h-8 w-3/4 rounded-lg" />
          <div className="ag-shimmer h-4 w-full rounded" />
          <div className="space-y-4 pt-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-start gap-3">
                <div className="ag-shimmer size-10 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-1.5">
                  <div className="ag-shimmer h-4 w-44 rounded" />
                  <div className="ag-shimmer h-3 w-4/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="mx-auto w-full max-w-lg space-y-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-7 lg:max-w-none">
          <div className="ag-shimmer h-6 w-48 rounded" />
          <div className="ag-shimmer h-4 w-full rounded" />
          <div className="ag-shimmer h-12 w-full rounded-2xl" />
          <div className="ag-shimmer h-11 w-full rounded-xl" />
          <div className="ag-shimmer h-11 w-full rounded-xl" />
          <div className="ag-shimmer h-12 w-full rounded-xl" />
        </section>
      </div>
    </LightPageShell>
  );
}

function DetailSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
        <div className="ag-shimmer h-80 w-full rounded-2xl" />
        <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="ag-shimmer h-7 w-3/4 rounded" />
          <div className="ag-shimmer h-4 w-full rounded" />
          <div className="ag-shimmer h-4 w-5/6 rounded" />
          <div className="ag-shimmer h-28 w-full rounded-xl" />
          <div className="ag-shimmer h-12 w-full rounded-full" />
        </div>
      </div>
    </LightPageShell>
  );
}

function ArticleSkeleton() {
  return (
    <LightPageShell withSearch={false}>
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="ag-shimmer h-7 w-64 max-w-full rounded" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className={`ag-shimmer h-4 rounded ${index % 3 === 2 ? "w-2/3" : "w-full"}`}
            />
          ))}
        </div>
      </div>
    </LightPageShell>
  );
}

/**
 * Esqueleto claro e específico para cada rota, evitando mostrar elementos de
 * outra tela (ex.: mostrar o esqueleto da Home ao abrir Perfil ou Loja).
 */
export function RouteSkeleton({ pathname = "/" }: { pathname?: string }) {
  const path = pathname.replace(/\/+$/, "") || "/";

  if (path.startsWith("/termos") || path.startsWith("/privacidade")) {
    return <ArticleSkeleton />;
  }
  if (/^\/loja\/.+/.test(path) || /^\/acc\/.+/.test(path)) {
    return <DetailSkeleton />;
  }
  if (path === "/loja") return <ShopHubSkeleton />;
  if (path.startsWith("/gift-cards") || path.startsWith("/plataformas")) {
    return <DigitalStoreSkeleton />;
  }
  if (path.startsWith("/ganhar")) return <GanharSkeleton />;
  if (
    path.startsWith("/entrar") ||
    path.startsWith("/criar-conta") ||
    path.startsWith("/recuperar-palavra-passe")
  ) {
    return <AuthSplitSkeleton />;
  }
  if (path.startsWith("/conta")) return <ContaSkeleton />;
  if (path.startsWith("/jogos") || path.startsWith("/explorar")) {
    return <JogosSkeleton />;
  }
  if (path.startsWith("/recargas") || path.startsWith("/acc")) {
    return <RecargasSkeleton />;
  }
  return <HomeSkeleton />;
}
