import { compressImage } from "@/lib/image";
import { supabase } from "@/lib/supabase";

const MAX_EDGE = 1400;
const JPEG_QUALITY = 0.78;
const STORAGE_BUCKET = "proofs";

function asDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
}

export async function uploadCatalogImage(file: File): Promise<string> {
  const image = await compressImage(file, { maxEdge: MAX_EDGE, quality: JPEG_QUALITY });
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
