// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { connect, createServer } from "node:net";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// .replit publishes the public URL (externalPort 80) on localPort 8080, while the dev server
// itself runs on 5000. Bridge 8080 -> 5000 so the *.replit.dev link keeps resolving no matter
// which of the two mappings ends up in .replit.
const APP_PORT = Number(process.env["APP_PORT"] ?? 5000);
const PUBLIC_BRIDGE_PORT = Number(process.env["PUBLIC_BRIDGE_PORT"] ?? 8080);

// Lovable's deploy build pins nitro (cloudflare-module). Local previews don't run
// nitro at all: they serve TanStack Start's own Node bundle (dist/server/server.js),
// which is what `vite preview` boots. Without this the preview had to run `vite dev`,
// whose client graph is ~15 MB — hydration lagged for tens of seconds and every
// control stayed dead until it finished.
const isLovableBuild =
  process.env["LOVABLE_SANDBOX"] === "1" || !!process.env["DEV_SERVER__PROJECT_PATH"];

// A Vercel define VERCEL=1 em todos os builds. Aí precisamos do nitro com o
// preset `vercel`: ele empacota a entrada do servidor como função serverless e
// escreve a Build Output API em `.vercel/output`, que a Vercel publica
// directamente. Fora da Vercel (preview local / sandbox Lovable) mantemos o
// comportamento antigo: sem nitro, para o `vite preview` local continuar a
// servir dist/server/server.js.
const isVercelBuild = process.env["VERCEL"] === "1" || process.env["VERCEL"] === "true";

// O nitro por omissão escolhe o runtime da função a partir do Node que corre o
// build: aqui é o 20 do Replit, e a Vercel descontinua `nodejs20.x` em
// 01/10/2026 (novos deploys falham). Fixamos 22.x explicitamente — LTS suportado
// e coerente com o `engines` do package.json.
const vercelNitro = {
  preset: "vercel",
  vercel: { functions: { runtime: "nodejs22.x" } },
};

function startPublicBridge() {
  const bridge = createServer((browser) => {
    const origin = connect({ port: APP_PORT, host: "127.0.0.1" });
    const drop = () => {
      browser.destroy();
      origin.destroy();
    };
    browser.on("error", drop);
    origin.on("error", drop);
    browser.pipe(origin);
    origin.pipe(browser);
  });

  bridge.on("error", () => {});
  bridge.listen(PUBLIC_BRIDGE_PORT, "0.0.0.0");
}

const isServeCommand =
  process.argv.includes("dev") ||
  process.argv.includes("serve") ||
  process.argv.includes("preview");

if (isServeCommand) {
  startPublicBridge();
}

export default defineConfig({
  nitro: isLovableBuild ? undefined : isVercelBuild ? vercelNitro : false,
  vite: {
    server: {
      allowedHosts: true,
      ws: process.env.REPLIT_DEV_DOMAIN
        ? {
            host: process.env.REPLIT_DEV_DOMAIN,
            protocol: "wss",
            clientPort: 5000,
          }
        : undefined,
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
