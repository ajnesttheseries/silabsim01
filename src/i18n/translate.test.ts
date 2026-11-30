import { describe, expect, it } from 'vitest'
import { normalizeKey, setDictionary, translate } from './translate'

describe('Thai → English translation', () => {
  setDictionary({
    'เริ่มเลย': "Let's go",
    'ใช้ไป {n} บาท ✓': 'Used {n} baht ✓',
    'แตะ "{x}" ที่ลูกศรชี้': 'Tap "{x}" where the arrow points',
    'ไมโครโฟน {n} ตัว': '{n} microphones',
    'ด่าน {n} · ภารกิจ {n}': 'Stage {n} · Mission {n}',
    '{x} ได้ {n} คะแนน': '{2} points for {1}',
    'ภารกิจ': 'Mission',
    'ผ่านแล้ว': 'Passed',
  })
  it('normalises keys like the extractor', () => {
    expect(normalizeKey('  ใช้ไป 1,506 บาท ✓ ')).toBe('ใช้ไป {n} บาท ✓')
    expect(normalizeKey('ห่าง 15°.')).toBe('ห่าง {n}°.')
  })
  it('translates exact text and keeps surrounding spaces and numbers', () => {
    expect(translate(' เริ่มเลย ')).toBe(" Let's go ")
    expect(translate('ใช้ไป 1,506 บาท ✓')).toBe('Used 1,506 baht ✓')
    expect(translate('ด่าน 2 · ภารกิจ 5')).toBe('Stage 2 · Mission 5')
  })
  it('fills {x} slots with recursively translated text, and can reorder them', () => {
    expect(translate('แตะ "ไมโครโฟน 2 ตัว" ที่ลูกศรชี้')).toBe('Tap "2 microphones" where the arrow points')
    expect(translate('ภารกิจ ได้ 7 คะแนน')).toBe('7 points for Mission')
  })
  it('splits compound lines and leaves unknown text as Thai', () => {
    expect(translate('ภารกิจ · ผ่านแล้ว')).toBe('Mission · Passed')
    expect(translate('ข้อความที่ไม่รู้จัก')).toBe('ข้อความที่ไม่รู้จัก')
    expect(translate('Hello 42')).toBe('Hello 42')
  })
})
