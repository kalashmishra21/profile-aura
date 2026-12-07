import fs from 'fs';
import { fileURLToPath } from 'url';

let cachedFont: ArrayBuffer | null = null;

export async function loadFont(): Promise<ArrayBuffer> {
  if (cachedFont) return cachedFont;

  // Resolve relative to the installed package, not the user's profile repository.
  const fontPath = fileURLToPath(new URL('../../../assets/fonts/Inter-Regular.woff', import.meta.url));
  const buffer = fs.readFileSync(fontPath);
  cachedFont = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return cachedFont;
}
