import { Link } from "@tanstack/react-router";
import { Gamepad2, Gem, Handshake, Store, Trophy, UserPlus } from "lucide-react";
import { useChrome } from "@/components/chrome-context";
import { CHAT_ADS } from "@/lib/chat-ads";

const AD_ICONS = [Gem, Gamepad2, Handshake, Store, UserPlus, Trophy];

type ChatAdCardProps = {
  /** Qual das ofertas de CHAT_ADS mostrar (por ordem, ciclo). */
  index: number;
  /** Abre o modal de vender conta do ecrã onde o cartão vive. */
  onSell: () => void;
  /** Fecha o chat antes de navegar ou abrir o checkout. */
  onClose: () => void;
};

/** Cartão de anúncio partilhado entre o chat de grupo e o chat de suporte. */
export function ChatAdCard({ index, onSell, onClose }: ChatAdCardProps) {
  const variant = index % CHAT_ADS.length;
  const ad = CHAT_ADS[variant];
  const Icon = AD_ICONS[variant] ?? Gem;
  const { openCheckout, openProfile, requireAuth } = useChrome();
  if (!ad) return null;

  return (
    <div className="my-1.5 flex justify-center px-1">
      <div className="w-full max-w-[26rem] overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/15 via-[#18222d] to-[#18222d] px-3.5 py-3 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-accent">
            <Icon size={11} aria-hidden="true" />
            {ad.tag}
          </span>
          <span className="rounded-sm bg-white/10 px-1.5 py-px font-mono text-[9px] uppercase tracking-wide text-[#8696a0]">
            Anúncio
          </span>
        </div>
        <p className="mt-1.5 font-display text-sm font-semibold text-white">{ad.title}</p>
        <p className="mt-0.5 text-[12px] leading-snug text-[#8696a0]">{ad.text}</p>
        <div className="mt-2.5 flex justify-end">
          {variant === 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                openCheckout({
                  kind: "recharge",
                  id: "ff-100",
                  name: "100 Diamantes",
                  price: "78 MT",
                  subtitle: "Free Fire África",
                  detail: "entrega rápida · recarga instantânea",
                  gameId: "free-fire",
                  group: "Recargas",
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </button>
          )}
          {variant === 1 && (
            <Link
              to="/acc"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0f9d58] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </Link>
          )}
          {variant === 2 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                requireAuth(() => onSell());
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </button>
          )}
          {variant === 3 && (
            <Link
              to="/loja"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </Link>
          )}
          {variant === 4 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                requireAuth(() => openProfile());
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </button>
          )}
          {variant === 5 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                openCheckout({
                  kind: "recharge",
                  id: "ff-100",
                  name: "100 Diamantes",
                  price: "78 MT",
                  subtitle: "Free Fire África",
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {ad.cta}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
