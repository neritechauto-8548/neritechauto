import { createHmac } from 'node:crypto';

export function codigoTotp(secret: string, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const normalized = secret.toUpperCase().replace(/[=\s-]/g, '');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const character of normalized) {
    const value = alphabet.indexOf(character);
    if (value < 0) throw new Error('PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET deve ser Base32.');
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (bytes.length < 10) throw new Error('PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET deve ter ao menos 80 bits.');

  const counter = Math.floor(nowSeconds / 30);
  const counterBytes = Buffer.alloc(8);
  counterBytes.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counterBytes).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24)
    | ((digest[offset + 1] & 0xff) << 16)
    | ((digest[offset + 2] & 0xff) << 8)
    | (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}
