const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// No depende de atob/btoa ni de Buffer: funciona tambien en el runtime nativo.
export function decodeBase64(text: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text))
    throw new Error('Base64 invalido');
  const length = text.length / 4 * 3 - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0);
  const bytes = new Uint8Array(length);
  let index = 0;
  for (let i = 0; i < text.length; i += 4) {
    const word = (alphabet.indexOf(text[i]) << 18) | (alphabet.indexOf(text[i + 1]) << 12)
      | (Math.max(0, alphabet.indexOf(text[i + 2])) << 6) | Math.max(0, alphabet.indexOf(text[i + 3]));
    for (const shift of [16, 8, 0]) if (index < length) bytes[index++] = (word >> shift) & 255;
  }
  return bytes;
}

export function encodeBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const word = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    text += alphabet[(word >> 18) & 63] + alphabet[(word >> 12) & 63]
      + (i + 1 < bytes.length ? alphabet[(word >> 6) & 63] : '=')
      + (i + 2 < bytes.length ? alphabet[word & 63] : '=');
  }
  return text;
}
