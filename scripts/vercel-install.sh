#!/usr/bin/env bash
# Instala as dependências no build da Vercel.
# O npm tem falhado nestes builds com "Exit handler never called!" (~75s, sempre),
# por isso tentamos por ordem: bun (bun.lock está no repo) -> npm ci -> npm install,
# imprimindo diagnóstico e o log de debug do npm se tudo falhar.
set -uo pipefail

echo "== ambiente =="
echo "node: $(node -v)"
echo "npm:  $(npm -v)"
echo "bun:  $(command -v bun >/dev/null 2>&1 && bun --version || echo 'não instalado')"
echo "registry: $(npm config get registry)"
df -h . 2>/dev/null | tail -1 || true

if command -v bun >/dev/null 2>&1; then
  echo "== tentativa 1/3: bun install --frozen-lockfile =="
  if bun install --frozen-lockfile; then
    echo "OK: dependências instaladas com bun"
    exit 0
  fi
  echo "AVISO: bun falhou; a seguir para o npm"
fi

echo "== tentativa 2/3: npm ci =="
if npm ci --no-audit --no-fund --ignore-scripts \
  --fetch-retries=5 --fetch-retry-maxtimeout=20000 --fetch-timeout=120000; then
  echo "OK: dependências instaladas com npm ci"
  exit 0
fi

last_log="$(ls -t /vercel/.npm/_logs/*.log 2>/dev/null | head -1 || true)"
if [ -n "$last_log" ]; then
  echo "== npm ci falhou; últimas linhas de $last_log =="
  tail -n 80 "$last_log"
fi

echo "== tentativa 3/3: npm install =="
if npm install --no-audit --no-fund --ignore-scripts \
  --fetch-retries=5 --fetch-retry-maxtimeout=20000 --fetch-timeout=120000; then
  echo "OK: dependências instaladas com npm install"
  exit 0
fi

last_log="$(ls -t /vercel/.npm/_logs/*.log 2>/dev/null | head -1 || true)"
if [ -n "$last_log" ]; then
  echo "== npm install falhou; últimas linhas de $last_log =="
  tail -n 80 "$last_log"
fi

echo "ERRO: todas as estratégias de instalação falharam"
exit 1
