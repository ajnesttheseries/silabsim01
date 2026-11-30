/**
 * The ESP32 firmware signs with its own SHA-256/HMAC (firmware/silab-esp32/silab_hmac.h).
 * This test reads that header's constant tables and runs the same steps here, then checks
 * the result against the official test vectors and against the web's WebCrypto signer —
 * so a typo in the firmware's constants would fail CI before reaching a board.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { hmac16 } from './protocol'

const header = readFileSync(new URL('../../../firmware/silab-esp32/silab_hmac.h', import.meta.url), 'utf8')
const table = (name: string) => {
  const m = header.match(new RegExp(`${name}\\[\\d+\\] = \\{([^}]*)\\}`))
  if (!m) throw new Error(`${name} not found`)
  return [...m[1].matchAll(/0x[0-9a-f]+/gi)].map((x) => Number.parseInt(x[0], 16) >>> 0)
}
const K = table('SILAB_K')
const H0 = table('SILAB_H0')

const ror = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0
function sha256(msg: Uint8Array): Uint8Array {
  const bits = msg.length * 8
  const padded = new Uint8Array(Math.ceil((msg.length + 9) / 64) * 64)
  padded.set(msg)
  padded[msg.length] = 0x80
  const dv = new DataView(padded.buffer)
  dv.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32))
  dv.setUint32(padded.length - 4, bits >>> 0)
  const h = [...H0]
  for (let o = 0; o < padded.length; o += 64) {
    const w = new Array<number>(64)
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)
      const mj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + mj) >>> 0
      hh = g
      g = f
      f = e
      e = (d + t1) >>> 0
      d = c
      c = b
      b = a
      a = (t1 + t2) >>> 0
    }
    ;[a, b, c, d, e, f, g, hh].forEach((v, i) => (h[i] = (h[i] + v) >>> 0))
  }
  const out = new Uint8Array(32)
  h.forEach((v, i) => new DataView(out.buffer).setUint32(i * 4, v))
  return out
}
function hmac(key: Uint8Array, msg: Uint8Array) {
  const k = new Uint8Array(64)
  k.set(key.slice(0, 64))
  const inner = sha256(new Uint8Array([...k.map((x) => x ^ 0x36), ...msg]))
  return sha256(new Uint8Array([...k.map((x) => x ^ 0x5c), ...inner]))
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
const enc = (s: string) => new TextEncoder().encode(s)

describe('firmware SHA-256 / HMAC tables', () => {
  it('has the full FIPS 180-4 tables', () => {
    expect(K).toHaveLength(64)
    expect(H0).toHaveLength(8)
  })

  it('SHA-256 of "abc" matches FIPS 180-4', () => {
    expect(hex(sha256(enc('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('HMAC matches RFC 4231 test case 2', () => {
    expect(hex(hmac(enc('Jefe'), enc('what do ya want for nothing?')))).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843')
  })

  it('the board and the web produce the same signature for a state line', async () => {
    const keyHex = '00112233445566778899aabbccddeeff'
    const key = new Uint8Array(keyHex.match(/../g)!.map((h) => Number.parseInt(h, 16)))
    const line = '{"t":"s","seq":12,"temp":28.4,"hum":61,"light":2310,"pot":1800,"btn":0,"led":1,"relay":0,"servo":90,"rgb":"#ff0000","buzz":0,"up":53120}'
    expect(hex(hmac(key, enc(line))).slice(0, 16)).toBe(await hmac16(keyHex, line))
  })
})
