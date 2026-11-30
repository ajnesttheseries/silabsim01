import { describe, expect, it } from 'vitest'
import { adcToLux, DEFAULT_STATE, hmac16, mergeState, newKey, newRoom, parseLine, parseWebLine, sanitize, signLine, splitSig, verifyLine } from './protocol'
import { VirtualBoard } from './virtual'

const fixed = () => 0.5 // no noise

describe('kit protocol', () => {
  it('parses device lines and ignores junk', () => {
    expect(parseLine('{"t":"s","seq":1,"temp":28.4}')).toMatchObject({ t: 's', temp: 28.4 })
    expect(parseLine('{"t":"h","fw":"x","id":"A","caps":["dht"]}')?.t).toBe('h')
    expect(parseLine('ets Jun  8 2016 00:22:57 rst:0x1')).toBeNull() // ESP32 boot noise on USB
    expect(parseLine('{"t":"zz"}')).toBeNull()
    expect(parseLine('{broken')).toBeNull()
  })

  it('accepts only commands and config from the web side', () => {
    expect(parseWebLine('{"t":"c","led":1}')).toMatchObject({ t: 'c', led: 1 })
    expect(parseWebLine('{"t":"s"}')).toBeNull()
  })

  it('clamps commands before they leave the browser', () => {
    expect(sanitize({ t: 'c', servo: 400, buzz: -5, rgb: 'red', led: 7 as 1 })).toEqual({ t: 'c', servo: 180, buzz: 0, led: 1 })
    expect(sanitize({ t: 'c', rgb: '#FF8800' }).rgb).toBe('#ff8800')
  })

  it('merges partial state reports', () => {
    const s = mergeState(DEFAULT_STATE, { t: 's', temp: 30.1, relay: 1 })
    expect(s.temp).toBe(30.1)
    expect(s.relay).toBe(1)
    expect(s.servo).toBe(DEFAULT_STATE.servo)
  })

  it('signs and verifies exactly like the firmware format', async () => {
    const key = '00112233445566778899aabbccddeeff'
    const json = '{"t":"s","seq":7,"temp":28.4}'
    const line = await signLine(key, json)
    expect(line).toMatch(/^\{"t":"s","seq":7,"temp":28\.4,"sig":"[0-9a-f]{16}"\}$/)
    expect(splitSig(line).payload).toBe(json)
    expect(await verifyLine(key, line)).toBe('ok')
    expect(await verifyLine(key, line.replace('28.4', '99.0'))).toBe('bad')
    expect(await verifyLine('ff'.repeat(16), line)).toBe('bad')
    expect(await verifyLine(key, json)).toBe('unsigned')
  })

  it('HMAC matches a known test vector (RFC 4231 case 2, truncated)', async () => {
    // key "Jefe", data "what do ya want for nothing?"
    const keyHex = [...new TextEncoder().encode('Jefe')].map((b) => b.toString(16).padStart(2, '0')).join('')
    expect(await hmac16(keyHex, 'what do ya want for nothing?')).toBe('5bdcc146bf60754e')
  })

  it('makes readable room codes and 128-bit keys', () => {
    expect(newRoom()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(newKey()).toMatch(/^[0-9a-f]{32}$/)
  })

  it('maps brighter LDR readings to more lux', () => {
    expect(adcToLux(3000)).toBeGreaterThan(adcToLux(1000))
  })
})

describe('virtual kit', () => {
  const run = (b: VirtualBoard, ms: number) => {
    for (let t = 0; t < ms; t += 100) b.tick(100)
  }

  it('says hello, reports state and acknowledges commands', async () => {
    const b = new VirtualBoard(fixed)
    const out: string[] = []
    b.start((l) => out.push(l))
    b.stop()
    await Promise.resolve()
    expect(parseLine(out[0])?.t).toBe('h')
    b.receive('{"t":"c","id":9,"led":1}')
    await new Promise((r) => setTimeout(r, 0))
    expect(out.some((l) => l.includes('"t":"ack"') && l.includes('"id":9'))).toBe(true)
    expect(b.state.led).toBe(1)
  })

  it('the fan really cools the room, and the vent a little more', () => {
    const b = new VirtualBoard(fixed)
    run(b, 60_000)
    const hot = b.state.temp!
    b.receive('{"t":"c","relay":1}')
    run(b, 60_000)
    const fan = b.state.temp!
    b.receive('{"t":"c","servo":180}')
    run(b, 60_000)
    expect(fan).toBeLessThan(hot - 3)
    expect(b.state.temp!).toBeLessThan(fan)
  })

  it('the servo travels at a real speed instead of jumping', () => {
    const b = new VirtualBoard(fixed)
    b.receive('{"t":"c","servo":0}')
    b.tick(100)
    expect(b.state.servo).toBeGreaterThan(0)
    run(b, 1000)
    expect(b.state.servo).toBe(0)
  })

  it('the LED and RGB strip raise the light reading; the knob is reported', () => {
    const b = new VirtualBoard(fixed)
    b.env = { sun: 0.1, heat: 0, pot: 3000 }
    b.tick(100)
    const dark = b.state.light
    b.receive('{"t":"c","led":1,"rgb":"#ffffff"}')
    b.tick(100)
    expect(b.state.light).toBeGreaterThan(dark + 500)
    expect(b.state.pot).toBe(3000)
  })

  it('signs state once given a key', async () => {
    const b = new VirtualBoard(fixed)
    const out: string[] = []
    b.start((l) => out.push(l))
    b.stop()
    const key = newKey()
    b.receive(`{"t":"cfg","key":"${key}"}`)
    b.report()
    await new Promise((r) => setTimeout(r, 20))
    const last = out.filter((l) => l.includes('"t":"s"')).pop()!
    expect(await verifyLine(key, last)).toBe('ok')
  })
})
