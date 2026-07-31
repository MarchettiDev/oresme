import type { Scene } from "./types";

/**
 * Escenas compartibles por URL: la escena viaja comprimida en el hash, así que
 * no hace falta backend ni cuenta para pasarle una lámina a alguien.
 */

const toBase64Url = (bytes: Uint8Array): string => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (text: string): Uint8Array => {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function squeeze(bytes: Uint8Array, mode: "deflate-raw"): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream(mode));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function expand(bytes: Uint8Array, mode: "deflate-raw"): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream(mode));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const hasCompression = () => typeof CompressionStream !== "undefined";

/** Codifica una escena para el hash de la URL. */
export async function encodeScene(scene: Scene): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(scene));
  if (!hasCompression()) return `r${toBase64Url(raw)}`;
  return `z${toBase64Url(await squeeze(raw, "deflate-raw"))}`;
}

/** Decodifica una escena desde el hash. Devuelve null si no es válida. */
export async function decodeScene(token: string): Promise<Scene | null> {
  try {
    const mode = token[0];
    const body = token.slice(1);
    const bytes = fromBase64Url(body);
    const raw = mode === "z" ? await expand(bytes, "deflate-raw") : bytes;
    const parsed = JSON.parse(new TextDecoder().decode(raw));
    return parsed && typeof parsed === "object" && Array.isArray(parsed.steps) ? (parsed as Scene) : null;
  } catch {
    return null;
  }
}

export async function shareUrl(scene: Scene, base = location.href.split("#")[0]): Promise<string> {
  return `${base}#s=${await encodeScene(scene)}`;
}

/** Lee la escena del hash actual, si hay una. */
export async function sceneFromHash(hash = location.hash): Promise<Scene | null> {
  const m = /[#&]s=([^&]+)/.exec(hash);
  return m ? decodeScene(decodeURIComponent(m[1])) : null;
}
