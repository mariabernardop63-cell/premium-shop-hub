// SHA-256 / HMAC-SHA256 / PBKDF2 em JavaScript puro.
// Usado como rede de segurança quando o navegador não expõe WebCrypto
// (contexto não seguro) e como caminho síncrono para os resumos do painel admin.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (value: number, bits: number) => ((value >>> bits) | (value << (32 - bits))) >>> 0;

export function sha256Bytes(message: Uint8Array): Uint32Array {
  const length = message.length;
  const withPadding = (((length + 8) >> 6) + 1) << 6;
  const block = new Uint8Array(withPadding);
  block.set(message);
  block[length] = 0x80;
  const bitLength = length * 8;
  const view = new DataView(block.buffer);
  view.setUint32(withPadding - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(withPadding - 4, bitLength >>> 0, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < withPadding; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const a = w[i - 15] as number;
      const b = w[i - 2] as number;
      const s0 = (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) >>> 0;
      const s1 = (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10)) >>> 0;
      w[i] = (((w[i - 16] as number) + s0 + (w[i - 7] as number) + s1) >>> 0) as number;
    }

    let a = h[0] as number;
    let b = h[1] as number;
    let c = h[2] as number;
    let d = h[3] as number;
    let e = h[4] as number;
    let f = h[5] as number;
    let g = h[6] as number;
    let hh = h[7] as number;

    for (let i = 0; i < 64; i += 1) {
      const s1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (hh + s1 + ch + (K[i] as number) + (w[i] as number)) >>> 0;
      const s0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = ((h[0] as number) + a) >>> 0;
    h[1] = ((h[1] as number) + b) >>> 0;
    h[2] = ((h[2] as number) + c) >>> 0;
    h[3] = ((h[3] as number) + d) >>> 0;
    h[4] = ((h[4] as number) + e) >>> 0;
    h[5] = ((h[5] as number) + f) >>> 0;
    h[6] = ((h[6] as number) + g) >>> 0;
    h[7] = ((h[7] as number) + hh) >>> 0;
  }

  return h;
}

const encoder = new TextEncoder();

/** Digesto SHA-256 em bytes, na ordem big-endian oficial do algoritmo. */
export function sha256DigestBytes(message: Uint8Array): Uint8Array {
  const words = sha256Bytes(message);
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i += 1) {
    const word = words[i] as number;
    out[i * 4] = (word >>> 24) & 0xff;
    out[i * 4 + 1] = (word >>> 16) & 0xff;
    out[i * 4 + 2] = (word >>> 8) & 0xff;
    out[i * 4 + 3] = word & 0xff;
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length >> 1);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function sha256(text: string): string {
  return bytesToHex(sha256DigestBytes(encoder.encode(text)));
}

/** PBKDF2-HMAC-SHA256 → hex. Usa WebCrypto quando existe; caso contrário, JS puro. */
export async function pbkdf2Hex(
  password: string,
  salt: string,
  iterations: number,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const key = await subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
      "deriveBits",
    ]);
    const bits = await subtle.deriveBits(
      { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
      key,
      256,
    );
    return bytesToHex(new Uint8Array(bits));
  }

  const passwordBytes = encoder.encode(password);
  const saltBytes = encoder.encode(salt);
  // Bloco único (dkLen = 32 bytes): U1 = PRF(P, S||INT(1)) e depois Ui = PRF(P, Ui-1).
  const first = new Uint8Array(saltBytes.length + 4);
  first.set(saltBytes);
  new DataView(first.buffer).setUint32(saltBytes.length, 1, false);

  let previous = hmacSha256Bytes(passwordBytes, first);
  const output = new Uint8Array(32);
  output.set(previous);
  for (let round = 2; round <= iterations; round += 1) {
    previous = hmacSha256Bytes(passwordBytes, previous);
    for (let i = 0; i < 32; i += 1) {
      output[i] = ((output[i] as number) ^ (previous[i] as number)) & 0xff;
    }
  }
  return bytesToHex(output);
}

export function hmacSha256Bytes(key: Uint8Array, message: Uint8Array): Uint8Array {
  let material = key;
  if (material.length > 64) {
    material = sha256DigestBytes(material);
  }
  const inner = new Uint8Array(64 + message.length);
  const outer = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i += 1) {
    const byte = material[i] ?? 0;
    inner[i] = byte ^ 0x36;
    outer[i] = byte ^ 0x5c;
  }
  inner.set(message, 64);
  const innerDigest = sha256DigestBytes(inner);
  outer.set(innerDigest, 64);
  return sha256DigestBytes(outer);
}
