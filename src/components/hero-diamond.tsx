import { cn } from "@/lib/utils";

const GEM_PATH = "M26 12 H74 L92 36 L50 90 L8 36 Z";

const INTERNAL_LINES =
  "M8 36 H92 M20 36 L26 12 M80 36 L74 12 M20 36 L50 90 M50 36 L50 90 M80 36 L50 90";

export function HeroDiamond({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid shrink-0 place-items-center [perspective:700px] [transform-style:preserve-3d]",
        className,
      )}
    >
      <span className="absolute size-[80%] rounded-full bg-accent/35 blur-lg [animation:ag-gem-glow_4s_ease-in-out_infinite]" />
      <svg
        viewBox="0 0 100 100"
        className="relative size-full [animation:ag-gem-float_6s_ease-in-out_infinite] [filter:drop-shadow(0_8px_16px_rgba(56,189,248,0.35))]"
      >
        <defs>
          <linearGradient id="ag-hero-gem-table" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3fdff" />
            <stop offset="100%" stopColor="#a5e5ff" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-crown-left" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d7f5ff" />
            <stop offset="100%" stopColor="#78cff5" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-crown-right" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5cbfef" />
            <stop offset="100%" stopColor="#2b7fc4" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-pav-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8ad9fa" />
            <stop offset="100%" stopColor="#2f86cc" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-pav-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e6faff" />
            <stop offset="100%" stopColor="#5bc0ec" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-pav-c" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4aafe6" />
            <stop offset="100%" stopColor="#1d6db4" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-pav-d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2f8ed4" />
            <stop offset="100%" stopColor="#124a8c" />
          </linearGradient>
          <linearGradient id="ag-hero-gem-shine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="ag-hero-gem-clip">
            <path d={GEM_PATH} />
          </clipPath>
        </defs>

        <path d="M26 12 H74 L80 36 H20 Z" fill="url(#ag-hero-gem-table)" />
        <path d="M8 36 L26 12 L20 36 Z" fill="url(#ag-hero-gem-crown-left)" />
        <path d="M92 36 L74 12 L80 36 Z" fill="url(#ag-hero-gem-crown-right)" />
        <path d="M8 36 L20 36 L50 90 Z" fill="url(#ag-hero-gem-pav-a)" />
        <path d="M20 36 L50 36 L50 90 Z" fill="url(#ag-hero-gem-pav-b)" />
        <path d="M50 36 L80 36 L50 90 Z" fill="url(#ag-hero-gem-pav-c)" />
        <path d="M80 36 L92 36 L50 90 Z" fill="url(#ag-hero-gem-pav-d)" />

        <path
          d={INTERNAL_LINES}
          fill="none"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d={GEM_PATH}
          fill="none"
          stroke="rgba(255,255,255,0.78)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        <g clipPath="url(#ag-hero-gem-clip)">
          <rect
            x="-46"
            y="-24"
            width="24"
            height="148"
            fill="url(#ag-hero-gem-shine)"
            className="[animation:ag-gem-shine_5s_ease-in-out_infinite]"
          />
        </g>
      </svg>
    </span>
  );
}
