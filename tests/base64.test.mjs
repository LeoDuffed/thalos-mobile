import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64, encodeBase64 } from '../src/lib/base64.ts';
import { parseUartPacket } from '../src/lib/uart.ts';

test('el codec nativo conserva todos los bytes y los rellenos base64', () => {
  for (let length = 0; length <= 256; length++) {
    const bytes = Uint8Array.from({ length }, (_, i) => i);
    const canonical = Buffer.from(bytes).toString('base64');
    assert.equal(encodeBase64(bytes), canonical);
    assert.deepEqual(decodeBase64(canonical), bytes);
  }
});

test('el UART funciona sin atob, btoa ni Buffer dentro del lector', () => {
  const data = Buffer.from('VL Centro: 100 mm | edad=5 ms\r\n');
  const payload = { session: '0123456789abcdef', sequence: 1, receivedAt: 1800000000000,
    encoding: 'base64', data: data.toString('base64'), byteLength: data.length };
  const saved = { atob: globalThis.atob, btoa: globalThis.btoa };
  try {
    globalThis.atob = undefined;
    globalThis.btoa = undefined;
    assert.deepEqual(parseUartPacket(payload).bytes, new Uint8Array(data));
    assert.equal(parseUartPacket({ ...payload, data: 'Zh==', byteLength: 1 }), null);
  } finally {
    globalThis.atob = saved.atob;
    globalThis.btoa = saved.btoa;
  }
});
