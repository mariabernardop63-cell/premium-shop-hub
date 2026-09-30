import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type GalleryProps = {
  /** Lista completa de fotos, sem duplicados (o primeiro costuma ser a principal). */
  images: string[];
  alt: string;
  /** Título do lightbox (nome do produto/conta). */
  title?: string;
  /** Etiqueta sobre a imagem principal (ex.: nome do jogo). */
  badge?: ReactNode;
  /** Classes do contentor principal — é aí que se define o aspeto. */
  frameClassName?: string;
  /** Como desenhar cada foto (mantém o enquadramento do produto). */
  renderImage?: (src: string, alt: string) => ReactNode;
  /** Miniaturas visíveis; a última mostra "+N" quando há mais fotos. */
  visibleThumbs?: number;
};

const SWIPE_PX = 45;

export function Gallery({
  images,
  alt,
  title,
  badge,
  frameClassName = "aspect-[16/10]",
  renderImage,
  visibleThumbs = 4,
}: GalleryProps) {
  const photos = useMemo(() => {
    const seen = new Set<string>();
    return images.filter((src) => {
      if (!src || seen.has(src)) return false;
      seen.add(src);
      return true;
    });
  }, [images]);

  const total = photos.length;
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const draw =
    renderImage ??
    ((src: string, imageAlt: string) => (
      <img src={src} alt={imageAlt} className="absolute inset-0 size-full object-cover" />
    ));

  const safeIndex = total > 0 ? Math.min(index, total - 1) : 0;
  const shown = photos[safeIndex];
  const count = Math.min(visibleThumbs, total);
  const overflow = total > visibleThumbs ? total - visibleThumbs : 0;

  const step = (delta: number) => {
    if (total < 2) return;
    setIndex((value) => (value + delta + total) % total);
  };

  const onTouchStart = (event: ReactTouchEvent) => {
    const touchEvent = event.touches[0];
    touch.current = touchEvent ? { x: touchEvent.clientX, y: touchEvent.clientY } : null;
  };

  const onTouchEnd = (event: ReactTouchEvent) => {
    const start = touch.current;
    touch.current = null;
    const end = event.changedTouches[0];
    if (!start || !end || total < 2) return;
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
    step(dx < 0 ? 1 : -1);
  };

  const openViewer = (next: number) => {
    setViewer(next);
    setIndex(next);
  };

  const arrowClass =
    "grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75";

  const frame = (
    <div
      className={cn(
        "relative touch-pan-y overflow-hidden rounded-xl border border-border bg-surface-2",
        frameClassName,
      )}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {shown ? (
        draw(shown, alt)
      ) : (
        <div className="absolute inset-0 grid place-items-center gap-2 text-muted-foreground">
          <ImageIcon className="size-9" strokeWidth={1.3} aria-hidden="true" />
          <span className="font-mono text-[11px] uppercase tracking-widest">Sem fotos</span>
        </div>
      )}

      {badge ? (
        <span className="absolute left-3 top-3 rounded-md bg-black/70 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
          {badge}
        </span>
      ) : null}

      {total > 1 && (
        <>
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => step(-1)}
            onTouchStart={(event) => event.stopPropagation()}
            className={cn(arrowClass, "absolute left-2 top-1/2 -translate-y-1/2")}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            aria-label="Foto seguinte"
            onClick={() => step(1)}
            onTouchStart={(event) => event.stopPropagation()}
            className={cn(arrowClass, "absolute right-2 top-1/2 -translate-y-1/2")}
          >
            <ChevronRight size={17} />
          </button>
          <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur">
            {safeIndex + 1}/{total}
          </span>
        </>
      )}
    </div>
  );

  const activeViewer = viewer !== null && viewer < total ? viewer : null;
  const viewerPhoto = activeViewer !== null ? photos[activeViewer] : undefined;

  return (
    <>
      {frame}

      {count > 0 && (
        <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
          {photos.slice(0, count).map((photo, position) => {
            const withOverflow = overflow > 0 && position === count - 1;
            const active = !withOverflow && position === safeIndex;
            return (
              <button
                key={`${photo}-${position}`}
                type="button"
                aria-label={
                  withOverflow ? `Ver todas as ${total} fotos` : `${alt}, foto ${position + 1}`
                }
                aria-current={active ? "true" : undefined}
                onClick={() => (withOverflow ? openViewer(position) : setIndex(position))}
                className={cn(
                  "relative aspect-[4/3] overflow-hidden rounded-lg border bg-surface transition-colors",
                  active ? "border-primary" : "border-border hover:border-primary/60",
                )}
              >
                {draw(photo, `${alt}, foto ${position + 1}`)}
                {withOverflow && (
                  <span className="absolute inset-0 grid place-items-center bg-black/60 font-display text-sm font-semibold text-white">
                    +{overflow}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <Dialog
        open={activeViewer !== null}
        onOpenChange={(open) => {
          if (!open) setViewer(null);
        }}
      >
        <DialogContent className="left-1/2 top-1/2 max-h-[92vh] w-[calc(100vw-1rem)] max-w-none translate-x-[-50%] translate-y-[-50%] gap-3 overflow-y-auto border-border bg-surface p-3 sm:max-w-4xl sm:gap-4 sm:rounded-xl sm:p-5">
          <DialogHeader className="pr-9 text-left">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              {total > 0 && activeViewer !== null ? `${activeViewer + 1} / ${total}` : ""}
            </p>
            <DialogTitle className="truncate font-display text-base font-semibold sm:text-lg">
              {title ?? alt}
            </DialogTitle>
          </DialogHeader>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-surface-2 sm:aspect-[16/10]">
            {activeViewer !== null && viewerPhoto
              ? draw(viewerPhoto, `${title ?? alt}, foto ${activeViewer + 1}`)
              : null}
            {total > 1 && activeViewer !== null && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  onClick={() => setViewer((value) => ((value ?? 0) - 1 + total) % total)}
                  className={cn(arrowClass, "absolute left-2 top-1/2 -translate-y-1/2")}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Foto seguinte"
                  onClick={() => setViewer((value) => ((value ?? 0) + 1) % total)}
                  className={cn(arrowClass, "absolute right-2 top-1/2 -translate-y-1/2")}
                >
                  <ChevronRight size={17} />
                </button>
              </>
            )}
          </div>

          {total > 1 && (
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
              {photos.map((photo, position) => (
                <button
                  key={`modal-${photo}-${position}`}
                  type="button"
                  aria-label={`${title ?? alt}, foto ${position + 1}`}
                  aria-current={position === activeViewer ? "true" : undefined}
                  onClick={() => {
                    setViewer(position);
                    setIndex(position);
                  }}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-md border bg-surface transition-colors",
                    position === activeViewer
                      ? "border-primary"
                      : "border-border hover:border-primary/60",
                  )}
                >
                  {draw(photo, `${title ?? alt}, miniatura ${position + 1}`)}
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
