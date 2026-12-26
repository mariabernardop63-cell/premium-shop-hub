import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

/**
 * Ícone minimalista de Jogos — traços arredondados com preenchimento duotone suave,
 * inspirado no conjunto de ícones arredondados de referência.
 */
export function GamesIcon({ size = 26, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6.5 7.5h11a4.5 4.5 0 0 1 4.42 5.33l-.7 3.74A2.6 2.6 0 0 1 18.66 19a2.5 2.5 0 0 1-2.06-1.08l-.92-1.32a1.8 1.8 0 0 0-1.48-.78H9.8a1.8 1.8 0 0 0-1.48.78l-.92 1.32A2.5 2.5 0 0 1 5.34 19a2.6 2.6 0 0 1-2.56-2.43l-.7-3.74A4.5 4.5 0 0 1 6.5 7.5Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M8.25 10.5v3" />
      <path d="M6.75 12h3" />
      <circle cx="15.25" cy="11.2" r="0.85" fill="currentColor" stroke="none" />
      <circle cx="17.25" cy="12.9" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Ícone minimalista de Loja — saco arredondado com detalhe interior limpo.
 */
export function StoreIcon({ size = 26, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5.4 8.5h13.2a1.8 1.8 0 0 1 1.79 1.62l.72 7.2A2.6 2.6 0 0 1 18.52 20H5.48a2.6 2.6 0 0 1-2.59-2.68l.72-7.2A1.8 1.8 0 0 1 5.4 8.5Z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M8.75 8.5V7a3.25 3.25 0 0 1 6.5 0v1.5" />
      <path d="M9.5 14.25h5" />
    </svg>
  );
}

/**
 * Ícone minimalista de Ganhar — caixa de prémio arredondada com laço limpo e brilho duotone.
 */
export function EarnIcon({ size = 26, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="4" y="9" width="16" height="4" rx="1.5" fill="currentColor" fillOpacity={0.14} />
      <path
        d="M5.5 13h13v5.25A2.25 2.25 0 0 1 16.25 20.5h-8.5A2.25 2.25 0 0 1 5.5 18.25V13Z"
        fill="currentColor"
        fillOpacity={0.1}
      />
      <path d="M12 9v11.5" />
      <path d="M12 9H8.6a2.1 2.1 0 1 1 0-4.2c1.9 0 3.4 4.2 3.4 4.2Z" />
      <path d="M12 9h3.4a2.1 2.1 0 1 0 0-4.2c-1.9 0-3.4 4.2-3.4 4.2Z" />
    </svg>
  );
}

/**
 * Ícone minimalista de Suporte — balão de conversa com estrela no canto superior direito,
 * directamente inspirado no ícone de chat da referência.
 */
export function SupportIcon({ size = 26, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M13.2 4.75H7.25A3.25 3.25 0 0 0 4 8v6.25a3.25 3.25 0 0 0 3.25 3.25h1.5v2.35l3.25-2.35h4.75A3.25 3.25 0 0 0 20 14.25v-2.4"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M18.25 3.75v3.5" />
      <path d="M16.5 5.5H20" />
      <path d="M8.5 11.25h5.5" />
    </svg>
  );
}

/**
 * Ícone minimalista de Início (barra inferior) inspirado no primeiro ícone da referência.
 */
export function HomeMinimalIcon({ size = 20, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4.5 10.6a2.5 2.5 0 0 1 .95-1.96l5.3-4.2a2 2 0 0 1 2.5 0l5.3 4.2a2.5 2.5 0 0 1 .95 1.96v6.4a2.75 2.75 0 0 1-2.75 2.75H7.25A2.75 2.75 0 0 1 4.5 17v-6.4Z"
        fill="currentColor"
        fillOpacity={0.12}
      />
      <path d="M9 15.25h6" />
    </svg>
  );
}

/**
 * Ícone minimalista de Minha Conta — silhueta arredondada com preenchimento duotone suave.
 */
export function UserAccountIcon({ size = 20, className, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="8.25" r="3.5" fill="currentColor" fillOpacity={0.14} />
      <path d="M5.25 19.25a6.75 6.75 0 0 1 13.5 0" fill="currentColor" fillOpacity={0.12} />
    </svg>
  );
}
