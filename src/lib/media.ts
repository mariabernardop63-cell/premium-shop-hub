import { supabase } from "@/lib/supabase";

const MAX_EDGE = 1400;
const JPEG_QUALITY = 0.78;
const STORAGE_BUCKET = "proofs";

async function compress(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob) return file;
    const name = file.name.replace(/\.\w+$/, "");
    return new File([blob], `${name || "imagem"}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

function asDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
}

export async function uploadCatalogImage(file: File): Promise<string> {
  const image = await compress(file);
  const name = image.name.replace(/[^\w.-]+/g, "-");
  const path = `catalog/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`;
  try {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, image, {
      upsert: true,
      contentType: image.type || "image/jpeg",
    });
    if (!error) {
      const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      if (data.publicUrl) return data.publicUrl;
    }
  } catch {
    /* sem storage — fica guardada como data url */
  }
  return asDataUrl(image);
}
