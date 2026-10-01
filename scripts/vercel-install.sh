#!/usr/bin/env bash
# Instala as dependências no build da Vercel.
# Falha anterior: os lockfiles continham URLs do registry interno do Replit
# (package-firewall.replit.internal), que não existe fora — ENOTFOUND em todos
# os downloads, o que fazia o npm crashar com "Exit handler never called!".
# Ordem: bun (bun.lock) -> npm ci -> npm install, com diagnóstico se tudo falhar.
set -uo pipefail

echo "== ambiente =="
echo "node: $(node -v)"
echo "npm:  $(npm -v)"
echo "bun:  $(command -v bun >/dev/null 2>&1 && bun --version || echo 'não instalado')"
echo "registry: $(npm config get registry)"
df -h . 2>/dev/null | tail -1 || true

if grep -qs 'package-firewall\.replit\.internal' package-lock.json bun.lock; then
  echo "== blindagem: a reescrever URLs do registry interno do Replit =="
  sed -i 's#http://package-firewall\.replit\.internal/npm/#https://registry.npmjs.org/#g' package-lock.json bun.lock
fi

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
