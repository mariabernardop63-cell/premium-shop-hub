import { Smartphone } from "lucide-react";
import { useState } from "react";

export function ProductPhoto({ src, alt }: { src?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-surface-2 text-muted-foreground">
        <Smartphone className="size-9" strokeWidth={1.3} aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setBroken(true)}
      className="absolute inset-0 size-full object-contain p-2 sm:p-4"
    />
  );
}
