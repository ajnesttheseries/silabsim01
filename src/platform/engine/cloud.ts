/**
 * Digital Platform lab — the cloud behind the "NOVA Friends" app on Children's Day.
 * Simple capacity/queueing model (not a real cloud simulator): servers, a load
 * balancer, database, cache, CDN, autoscaling, availability zones, backups, cost.
 * Pure TypeScript (no React/three) so it can be unit-tested.
 */

/** requests one app server handles per second at 100% load */
export const SERVER_RPS = 500
/** queries per second the database handles at 100% load */
export const DB_QPS = 1200
/** share of requests that are photos/videos (served by the CDN when it is on) */
export const MEDIA_SHARE = 0.4
/** share of database reads answered by the cache when it is on */
export const CACHE_HIT = 0.8
/** keep servers and the database below this load so the app stays fast */
export const SAFE_LOAD = 0.75
export const NORMAL_RPS = 200
export const PEAK_RPS = 3000
export const MAX_SERVERS = 12
/** fake booking requests per second from a bot attack (blocked by the WAF) */
export const BOT_RPS = 4000

export interface CloudCfg {
  /** domain name nova-friends.app points at the platform */
  dns: boolean
  /** the app is connected to the database */
  dbLinked: boolean
  lb: boolean
  /** number of servers (fixed mode) */
  servers: number
  cache: boolean
  cdn: boolean
  autoscale: boolean
  asMin: number
  asMax: number
  /** autoscaling keeps each server near this load (0–1) */
  asTarget: number
  zones: 1 | 2
  backup: boolean
  /** HTTPS: traffic between phones and the app is encrypted */
  https: boolean
  /** firewall: the database only accepts the app servers, not the internet */
  dbPrivate: boolean
  /** web application firewall: filters bots and attack requests before the servers */
  waf: boolean
}

export const defaultCloud = (): CloudCfg => ({ dns: false, dbLinked: false, lb: false, servers: 1, cache: false, cdn: false, autoscale: false, asMin: 1, asMax: 10, asTarget: 0.9, zones: 1, backup: false, https: false, dbPrivate: false, waf: false })
export const solutionCloud = (): CloudCfg => ({ dns: true, dbLinked: true, lb: true, servers: 5, cache: true, cdn: true, autoscale: true, asMin: 2, asMax: 8, asTarget: 0.7, zones: 2, backup: true, https: true, dbPrivate: true, waf: true })

export interface LoadState {
  online: boolean
  /** why the app is offline, if it is */
  offline: string | null
  /** servers that actually receive traffic */
  serving: number
  serverRps: number
  serverLoad: number
  dbQps: number
  dbLoad: number
  latencyMs: number
  /** share of requests that fail (0–1) */
  errors: number
}

const queue = (l: number) => (80 * Math.min(l, 0.95)) / (1 - Math.min(l, 0.95))

/**
 * How the platform copes with `rps` requests per second given `running` healthy servers.
 * During a bot attack, fake booking requests reach the servers (and half of them the database) unless the WAF blocks them.
 */
export function loadAt(c: CloudCfg, rps: number, running: number, attack = false): LoadState {
  const offline = !c.dns ? 'ยังไม่ได้ผูกชื่อเว็บ คนจึงหาแอปไม่เจอ' : running < 1 ? 'ไม่มีเซิร์ฟเวอร์ที่ทำงานอยู่' : !c.dbLinked ? 'แอปยังไม่ได้ต่อกับฐานข้อมูล จองรอบไม่ได้' : null
  const serving = c.lb ? running : Math.min(running, 1)
  const bots = attack && !c.waf ? BOT_RPS : 0
  const appRps = rps * (c.cdn ? 1 - MEDIA_SHARE : 1)
  const serverRps = appRps + bots
  const serverLoad = serving > 0 ? serverRps / (serving * SERVER_RPS) : Infinity
  const dbQps = appRps * (c.cache ? 1 - CACHE_HIT : 1) + bots * 0.5
  const dbLoad = dbQps / DB_QPS
  const worst = Math.max(serverLoad, dbLoad)
  if (offline) return { online: false, offline, serving, serverRps, serverLoad, dbQps, dbLoad, latencyMs: 0, errors: 1 }
  return {
    online: true,
    offline: null,
    serving,
    serverRps,
    serverLoad,
    dbQps,
    dbLoad,
    latencyMs: Math.round(60 + queue(serverLoad) + queue(dbLoad)),
    errors: worst > 1 ? 1 - 1 / worst : 0,
  }
}

/** Servers needed so each stays at or below `target` load for `rps`. */
export const serversFor = (c: Pick<CloudCfg, 'cdn'>, rps: number, target: number) => Math.ceil((rps * (c.cdn ? 1 - MEDIA_SHARE : 1)) / (SERVER_RPS * target))

/* ---------------- cost (บาท) ---------------- */
export const PRICE = { serverHour: 25, db: 200, lb: 100, cache: 80, cdn: 120, backup: 40, waf: 60 }
export const BUDGET = 1600
/** fixed daily price of everything except the servers */
export const servicesCost = (c: CloudCfg) => PRICE.db + (c.lb ? PRICE.lb : 0) + (c.cache ? PRICE.cache : 0) + (c.cdn ? PRICE.cdn : 0) + (c.backup ? PRICE.backup : 0) + (c.waf ? PRICE.waf : 0)

/* ---------------- Children's Day: 09:00–21:00 in 5-minute steps ---------------- */
export const DAY_START = 9 * 60
export const DAY_END = 21 * 60
export const STEP_MIN = 5
/** new servers take this long to start (minutes) */
export const BOOT_MIN = 10
export const ZONE_DOWN = { from: 15 * 60, to: 15 * 60 + 30 }
export const DATA_LOSS_AT = 20 * 60
/** bots flood the booking page */
export const BOT_ATTACK = { from: 16 * 60 + 30, to: 17 * 60 }
/** someone tries to log in to the database straight from the internet */
export const HACK_AT = 18 * 60

const CURVE: Array<[number, number]> = [
  [9 * 60, 200],
  [10 * 60 + 30, 1200],
  [12 * 60, 1500],
  [12 * 60 + 30, 2300],
  [13 * 60, 3000],
  [14 * 60, 2600],
  [15 * 60, 1800],
  [17 * 60, 1200],
  [19 * 60, 900],
  [21 * 60, 200],
]
export function trafficAt(min: number) {
  for (let i = 1; i < CURVE.length; i++) {
    const [t1, v1] = CURVE[i]
    const [t0, v0] = CURVE[i - 1]
    if (min <= t1) return v0 + ((v1 - v0) * (min - t0)) / (t1 - t0)
  }
  return CURVE[CURVE.length - 1][1]
}
export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

export interface DayPoint extends LoadState {
  min: number
  rps: number
  running: number
  booting: number
  zoneDown: boolean
  attack: boolean
}

export function simulateDay(c: CloudCfg) {
  const pts: DayPoint[] = []
  // servers are spread over the zones; each entry is the minute it becomes ready
  let fleet: Array<{ ready: number; zone: 0 | 1 }> = []
  const target = c.autoscale ? c.asTarget : 1
  const add = (n: number, at: number) => {
    for (let i = 0; i < n; i++) {
      const zoneCount = [0, 1].map((z) => fleet.filter((f) => f.zone === z).length)
      const zone: 0 | 1 = c.zones === 2 && zoneCount[1] < zoneCount[0] ? 1 : 0
      fleet.push({ ready: at, zone })
    }
  }
  const start = c.autoscale ? Math.min(c.asMax, Math.max(c.asMin, serversFor(c, trafficAt(DAY_START), target))) : c.servers
  add(start, DAY_START)
  let cost = servicesCost(c)
  for (let min = DAY_START; min <= DAY_END; min += STEP_MIN) {
    const rps = trafficAt(min)
    const zoneDown = min >= ZONE_DOWN.from && min < ZONE_DOWN.to
    const attack = min >= BOT_ATTACK.from && min < BOT_ATTACK.to
    // a zone outage takes out every server in zone 0 (with one zone: all of them)
    if (min === ZONE_DOWN.from) fleet = fleet.filter((f) => f.zone !== 0 || c.zones === 1)
    // with a single zone, nothing is alive while that zone is down
    const alive = zoneDown && c.zones === 1 ? [] : fleet
    const running = alive.filter((f) => f.ready <= min).length
    const booting = alive.length - running
    if (c.autoscale && !(zoneDown && c.zones === 1)) {
      const want = Math.min(c.asMax, Math.max(c.asMin, serversFor(c, rps, c.asTarget)))
      if (want > alive.length) {
        const nb = want - alive.length
        for (let i = 0; i < nb; i++) fleet.push({ ready: min + BOOT_MIN, zone: c.zones === 2 && !zoneDown ? (i % 2 === 0 ? 1 : 0) : 1 })
      } else if (want < running) {
        // scale in: remove ready servers, keeping the zones balanced
        let extra = running - want
        fleet = fleet.filter((f) => {
          if (extra > 0 && f.ready <= min) {
            extra--
            return false
          }
          return true
        })
      }
    }
    if (!c.autoscale && c.zones === 2 && min === ZONE_DOWN.to) {
      // without autoscaling nobody replaces the lost servers; they come back when the zone recovers
      add(c.servers - fleet.length, min)
    }
    cost += alive.length * PRICE.serverHour * (STEP_MIN / 60)
    pts.push({ ...loadAt(c, rps, zoneDown && c.zones === 1 ? 0 : running, attack), min, rps, running: zoneDown && c.zones === 1 ? 0 : running, booting, zoneDown, attack })
  }
  return { pts, cost: Math.round(cost) }
}

export interface Checkpoint {
  id: string
  th: string
  pass: boolean
  note: string
}

export function runDayTest(c: CloudCfg) {
  const { pts, cost } = simulateDay(c)
  const normal = pts.filter((p) => !(p.min >= ZONE_DOWN.from && p.min < ZONE_DOWN.to + 15) && !p.attack)
  const worstErr = Math.max(...normal.map((p) => p.errors))
  const worstLat = Math.max(...normal.map((p) => p.latencyMs))
  const peakAt = normal.reduce((a, b) => (b.errors > a.errors || (b.errors === a.errors && b.latencyMs > a.latencyMs) ? b : a), normal[0])
  const peakOk = worstErr <= 0.01 && worstLat <= 800
  const during = pts.filter((p) => p.zoneDown)
  const after = pts.filter((p) => p.min >= ZONE_DOWN.to + 15 && p.min < ZONE_DOWN.to + 60)
  const survived = during.every((p) => p.online && p.errors < 0.5) && after.every((p) => p.errors <= 0.01)
  const checkpoints: Checkpoint[] = [
    {
      id: 'peak',
      th: 'ช่วงคนเข้าเยอะที่สุด (ข่าวทีวีตอนเที่ยง) แอปไม่ล่มและไม่ช้า',
      pass: peakOk,
      note: peakOk
        ? `ช้าสุด ${worstLat} ms ไม่มีคำขอล้มเหลว ✓`
        : worstErr > 0.01
          ? peakAt.dbLoad > peakAt.serverLoad
            ? `เวลา ${clock(peakAt.min)} ฐานข้อมูลรับไม่ไหว (ทำงาน ${Math.round(peakAt.dbLoad * 100)}%) คำขอล้มเหลว ${Math.round(peakAt.errors * 100)}% ลองเปิด Cache`
            : `เวลา ${clock(peakAt.min)} คนเข้า ${Math.round(peakAt.rps)} ครั้ง/วินาที แต่มีเครื่องพร้อมแค่ ${peakAt.running} เครื่อง คำขอล้มเหลว ${Math.round(peakAt.errors * 100)}%`
          : `ไม่ล่มแต่ช้าถึง ${worstLat} ms ที่ ${clock(peakAt.min)} (เกิน 800 ms) เครื่องทำงานหนักเกินไป`,
    },
    {
      id: 'zone',
      th: 'ศูนย์ข้อมูลโซน A ดับตอน 15:00 แอปยังใช้ได้',
      pass: survived,
      note: c.zones === 1 ? 'ทุกเครื่องอยู่โซนเดียว พอโซนดับ แอปล่มทั้งหมด 30 นาที' : survived ? 'เครื่องในโซน B รับงานต่อ และระบบเปิดเครื่องใหม่มาแทนได้ทัน ✓' : 'โซน B เหลือเครื่องน้อยเกินไป รับงานไม่ไหว หรือไม่มีใครเปิดเครื่องใหม่มาแทน',
    },
    {
      id: 'security',
      th: 'บอทยิงจองปลอมตอน 16:30 และแฮกเกอร์ลองเจาะฐานข้อมูลตอน 18:00 แอปยังปลอดภัย',
      pass: c.waf && c.dbPrivate && c.https,
      note: securityNote(c),
    },
    {
      id: 'backup',
      th: 'มีคนลบข้อมูลการจองผิดตอน 20:00 กู้คืนได้',
      pass: c.backup,
      note: c.backup ? 'กู้คืนจากข้อมูลสำรองเมื่อคืนได้ทันที ✓' : 'ไม่มีข้อมูลสำรอง รายการจองของเด็ก ๆ หายหมด',
    },
    {
      id: 'cost',
      th: `ค่าคลาวด์ทั้งวันไม่เกินงบ ${BUDGET.toLocaleString()} บาท`,
      pass: cost <= BUDGET,
      note: cost <= BUDGET ? `ใช้ไป ${cost.toLocaleString()} บาท ✓` : `ใช้ไป ${cost.toLocaleString()} บาท เกินงบ${c.autoscale ? '' : ' เปิดเครื่องไว้ตลอดวันทั้งที่ช่วงเช้าและค่ำคนน้อย ลองใช้ Autoscaling'}`,
    },
  ]
  return { checkpoints, score: checkpoints.filter((x) => x.pass).length, total: checkpoints.length, pts, cost }
}

/** What went wrong (or right) in the security checkpoint, in plain Thai. */
export function securityNote(c: CloudCfg) {
  const bad: string[] = []
  if (!c.waf) bad.push('ไม่มี WAF: บอทยิงจองปลอม 4,000 ครั้ง/วินาที แอปล่มและรอบถูกจองเต็มด้วยชื่อปลอม')
  if (!c.dbPrivate) bad.push('ฐานข้อมูลเปิดสู่อินเทอร์เน็ต: แฮกเกอร์เข้าถึงชื่อและเบอร์โทรผู้ปกครองได้')
  if (!c.https) bad.push('ไม่มี HTTPS: รหัสผ่านถูกดักอ่านได้จาก Wi-Fi สาธารณะ')
  return bad.length ? bad.join(' · ') : 'WAF บล็อกบอท · ไฟร์วอลล์กั้นแฮกเกอร์ไว้ · ข้อมูลเข้ารหัสด้วย HTTPS ✓'
}
