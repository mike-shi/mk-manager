/**
 * 场景静态数据（确定性随机，保证每次进入画面一致）
 * 输出纯数据：建筑体块 / 窗灯实例 / 航标灯 / 行道树 / 路灯 / 锥桶 / 围挡 / 信号灯
 */
import { mulberry32 } from '../math'
import {
  CONE_S0, CONE_S1, S_CROSS1, S_MAX, S_SIGNAL2, centerAt, groundPoint,
} from '../route'

const WINDOW_COLORS = [
  [255, 196, 92], [255, 176, 80], [92, 208, 235], [200, 216, 238], [255, 138, 30],
]

function pickWindowColor(rng) {
  const r = rng()
  if (r < 0.52) return WINDOW_COLORS[0]
  if (r < 0.72) return WINDOW_COLORS[1]
  if (r < 0.86) return WINDOW_COLORS[2]
  if (r < 0.95) return WINDOW_COLORS[3]
  return WINDOW_COLORS[4]
}

const shade = (rgb, f) => [
  Math.min(255, Math.round(rgb[0] * f)),
  Math.min(255, Math.round(rgb[1] * f)),
  Math.min(255, Math.round(rgb[2] * f)),
]

/** 平面法向 (nx, nz) → 让其 +Z 朝向法向的 Y 轴旋转角 */
const faceYaw = (nx, nz) => Math.atan2(nx, nz)

/** 记录一个窗灯实例（世界坐标 + 朝向 + 颜色） */
function pushWindow(windows, s, lat, y, nx, nz, rgb, alpha, rng) {
  const p = groundPoint(s, lat, y)
  windows.push({
    x: p[0], y: p[1], z: p[2],
    yaw: faceYaw(nx, nz),
    w: 1.1, h: 1.15,
    color: shade(rgb, alpha),
  })
}

function buildBuilding(side, s0, s1, inner, depth, h, baseRGB, seed, windows) {
  const rng = mulberry32(seed)
  const lIn = side * inner
  const lOut = side * (inner + depth)

  // 临街面窗灯（面向道路）
  for (let ws = s0 + 1.1; ws < s1 - 1.5; ws += 2.0) {
    for (let wy = 2.5; wy < h - 1.3; wy += 2.3) {
      if (rng() < 0.34) {
        const c = centerAt(ws + 0.55)
        const nx = -side * c.rx
        const nz = -side * c.rz
        pushWindow(windows, ws + 0.55, lIn - side * 0.05, wy + 0.575, nx, nz,
          pickWindowColor(rng), 0.48 + rng() * 0.3, rng)
      }
    }
  }

  // 两个端面窗灯
  for (const [s, dir] of [[s0, -1], [s1, 1]]) {
    const c = centerAt(s)
    for (let l = inner + 1.1; l < inner + depth - 1.5; l += 2.0) {
      for (let wy = 2.5; wy < h - 1.3; wy += 2.3) {
        if (rng() < 0.22) {
          pushWindow(windows, s + dir * 0.05, side * (l + 0.55), wy + 0.575,
            c.tx * dir, c.tz * dir, pickWindowColor(rng), 0.42 + rng() * 0.28, rng)
        }
      }
    }
  }

  const mid = (s0 + s1) / 2
  const cMid = centerAt(mid)
  const center = groundPoint(mid, side * (inner + depth / 2), h / 2)
  const out = {
    x: center[0], y: h / 2, z: center[2],
    yaw: Math.atan2(-cMid.rz, cMid.rx),
    across: depth,
    height: h,
    along: s1 - s0,
    color: shade(baseRGB, 1.25).map((v) => v / 255),
  }
  if (h > 27) {
    const b = groundPoint(s0 + (s1 - s0) * 0.25, lIn, h + 1.3)
    out.beacon = { x: b[0], y: b[1], z: b[2] }
  }
  return out
}

function createData() {
  const buildings = []
  const windows = []
  const beacons = []
  {
    const rng = mulberry32(20261229)
    const bases = [[17, 26, 44], [14, 22, 38], [20, 29, 48], [12, 20, 34]]
    for (const side of [1, -1]) {
      let s = -26 + rng() * 12
      while (s < S_MAX) {
        if (rng() < 0.13) { s += 13 + rng() * 13; continue }
        const along = 9 + rng() * 12
        const depth = 11 + rng() * 9
        const inner = 16.2 + rng() * 3.2
        const h = 10 + Math.pow(rng(), 1.7) * 36 + (side < 0 ? 2 : 0)
        const base = bases[(rng() * bases.length) | 0]
        const seed = (rng() * 1e9) | 0
        const b = buildBuilding(side, s, s + along, inner, depth, h, base, seed, windows)
        if (b.beacon) beacons.push(b.beacon)
        buildings.push(b)
        s += along + 1.4 + rng() * 2.6
      }
    }
  }

  const trees = []
  {
    const rng = mulberry32(8801)
    for (const side of [1, -1]) {
      for (let s = -8 + rng() * 9; s < S_MAX; s += 15 + rng() * 9) {
        const lat = side * (12.2 + rng() * 0.5)
        const p = groundPoint(s, lat, 0.12)
        trees.push({ x: p[0], z: p[2], h: 3.3 + rng() * 1.4, r: 1.55 + rng() * 0.65, tone: rng() })
      }
    }
  }

  const lamps = []
  for (let s = 6, i = 0; s < S_MAX; s += 34, i++) {
    const side = i % 2 === 0 ? 1 : -1
    const c = centerAt(s)
    lamps.push({
      s, side,
      yaw: Math.atan2(-c.rz, c.rx),
      base: groundPoint(s, side * 8.45, 0.12),
      arm: groundPoint(s, side * 7.65, 7.36),
      head: groundPoint(s, side * 6.85, 7.3),
      pool: groundPoint(s, side * 5.1, 0.04),
    })
  }

  const cones = []
  for (let i = 0; i < 5; i++) {
    cones.push({ s: CONE_S0 + i * 5.4, lat: 5.12 + (i % 2) * 0.3 })
  }
  const barrier = { s: CONE_S1 - 3.2, lat: 5.15 }

  const signals = [
    { s: S_CROSS1 + 4.2, side: 1, state: 'green' },
    { s: S_SIGNAL2, side: 1, state: 'red' },
  ]

  return { buildings, windows, beacons, trees, lamps, cones, barrier, signals }
}

export const SCENE_DATA = createData()
