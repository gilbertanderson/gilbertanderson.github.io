// Door codes for tickets: the club's monogram plus eight characters that
// can't be confused with each other when read aloud at the door.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function ticketCode(monogram: string): string {
  const pick = () => {
    const bytes = new Uint8Array(8);
    if (typeof globalThis.crypto?.getRandomValues === 'function') crypto.getRandomValues(bytes);
    else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  };
  const c = pick();
  return `${monogram}-${c.slice(0, 4)}-${c.slice(4)}`;
}
