/**
 * 无人车路线与运动模型
 * ------------------------------------------------------------------
 * 世界坐标（单位：米）：x 为东，z 为南（车辆沿 -z 方向前进），y 向上。
 * 路线用弧长 s ∈ [S_MIN, S_MAX] 参数化；道路中心线 roadX(s) 决定水平弯曲。
 * 速度曲线按时间给出，积分后归一到 ROUTE_LEN，保证「车速读数」与「位移」一致。
 */
import { clamp, lerp, smooth, smoothstep } from './math'

export const DURATION = 200 // 回放总时长（秒）
export const ROUTE_LEN = 720 // 路线长度（米）
export const S_MIN = -30 // 道路向起点外延伸
export const S_MAX = ROUTE_LEN + 80 // 道路向终点外延伸

export const BASE_LAT = 22.5266
export const BASE_LON = 113.9408
export const START_CLOCK = 14 * 3600 + 32 * 60 + 8 // 2026-09-16 14:32:08

// 道路横断面（lat：向右为正）
export const LANE_W = 3.5
export const LANE_OUTER = 5.25 // 右侧外侧车道（默认行驶车道）
export const LANE_INNER = 1.75 // 右侧内侧车道（借道避让车道）
export const ROAD_HALF = 7.3 // 路面半宽
export const EDGE_LINE = 6.85 // 路缘实线
export const SIDEWALK_IN = 7.3
export const SIDEWALK_OUT = 12.8 // 人行道 + 树池带（外沿到建筑退线之间留空）

// 速度曲线关键帧：[时间 s, 车速 km/h]
const SPEED_KEYS = [
  [0, 0], [2.5, 5], [9, 17], [21, 18], [26, 9], [34, 9], [42, 20], [60, 20],
  [66, 13], [80, 12.5], [96, 15], [112, 15], [120, 19], [138, 19], [149, 21],
  [155, 7], [160, 0], [168.5, 0], [175, 11], [183, 21], [192, 21], [196.5, 6], [200, 0],
]

export function speedAt(t) {
  if (t <= 0) return 0
  for (let i = 1; i < SPEED_KEYS.length; i++) {
    const [t1, v1] = SPEED_KEYS[i]
    const [t0, v0] = SPEED_KEYS[i - 1]
    if (t <= t1) return lerp(v0, v1, smooth((t - t0) / (t1 - t0)))
  }
  return 0
}

// 对速度积分得到里程，再归一到路线长度
const STEP_T = 0.1
const N_STEPS = Math.round(DURATION / STEP_T)
const sTable = new Float64Array(N_STEPS + 1)
{
  const dist = new Float64Array(N_STEPS + 1)
  let acc = 0
  for (let i = 1; i <= N_STEPS; i++) {
    acc += (speedAt((i - 0.5) * STEP_T) / 3.6) * STEP_T
    dist[i] = acc
  }
  const rawTotal = dist[N_STEPS] || 1
  for (let i = 0; i <= N_STEPS; i++) sTable[i] = (dist[i] / rawTotal) * ROUTE_LEN
}

export function sAtTime(t) {
  const f = clamp(t, 0, DURATION) / STEP_T
  const i = Math.min(N_STEPS - 1, Math.floor(f))
  const frac = f - i
  return sTable[i] + (sTable[i + 1] - sTable[i]) * frac
}

export function timeAtS(s) {
  const target = clamp(s, 0, ROUTE_LEN)
  let lo = 0
  let hi = N_STEPS
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sTable[mid] < target) lo = mid + 1
    else hi = mid
  }
  if (lo === 0) return 0
  const a = sTable[lo - 1]
  const b = sTable[lo]
  const f = b > a ? (target - a) / (b - a) : 0
  return (lo - 1 + f) * STEP_T
}

// ---------------- 道路中心线与局部坐标系 ----------------

export function roadX(s) {
  return 24 * Math.sin(s / 135) + 5.5 * Math.sin(s / 57 + 1.0)
}
function roadDX(s) {
  return (24 / 135) * Math.cos(s / 135) + (5.5 / 57) * Math.cos(s / 57 + 1.0)
}

/**
 * s 处的道路中心点与局部基：
 *  T = (tx, tz) 前进切线；R = (rx, rz) 向右法向；lat 沿 R 方向偏移
 */
export function centerAt(s) {
  const d = roadDX(s)
  const inv = 1 / Math.hypot(d, 1)
  const tx = d * inv
  const tz = -inv
  return { x: roadX(s), z: -s, tx, tz, rx: -tz, rz: tx }
}

/** 世界坐标点：沿路线 s、横向 lat、高度 y */
export function groundPoint(s, lat, y = 0) {
  const c = centerAt(s)
  return [c.x + c.rx * lat, y, c.z + c.rz * lat]
}

// 路径起点（s=0 处外侧车道中心）作为经纬度基准
export const P0 = (() => {
  const c = centerAt(0)
  return [c.x + c.rx * LANE_OUTER, 0, c.z + c.rz * LANE_OUTER]
})()

// ---------------- 车道变化：借道避让施工锥桶 ----------------

export const SHIFT_S0 = sAtTime(62)
export const SHIFT_S1 = SHIFT_S0 + 24
export const CONE_S0 = SHIFT_S1 + 4
export const CONE_S1 = CONE_S0 + 26
export const BACK_S0 = CONE_S1 + 15
export const BACK_S1 = BACK_S0 + 24
export const BACK_T = timeAtS(BACK_S0)

/** s 处的横向偏移（换道平滑过渡） */
export function laneLat(s) {
  const a = smoothstep(SHIFT_S0, SHIFT_S1, s)
  const b = smoothstep(BACK_S0, BACK_S1, s)
  return LANE_OUTER - (LANE_OUTER - LANE_INNER) * clamp(a - b, 0, 1)
}

export function pathPoint(s, lat = laneLat(s)) {
  return groundPoint(s, lat, 0)
}

/** 车辆位姿：位置 + 切线/右向基（用前后两点差分求航向，天然跟随换道） */
export function vehiclePose(s) {
  const p = pathPoint(s)
  const a = pathPoint(Math.max(S_MIN, s - 0.8))
  const b = pathPoint(Math.min(ROUTE_LEN + 40, s + 0.8))
  let tx = b[0] - a[0]
  let tz = b[2] - a[2]
  const inv = 1 / (Math.hypot(tx, tz) || 1)
  tx *= inv
  tz *= inv
  return { pos: p, tx, tz, rx: -tz, rz: tx, s }
}

// ---------------- 斑马线 / 停止线 / 信号灯位置 ----------------

export const S_CROSS1 = sAtTime(30) // 第一处斑马线（通过）
export const S_STOP2 = sAtTime(160) // 第二处斑马线前停车位置
export const S_CROSS2 = S_STOP2 + 6.6 // 第二处斑马线中心
export const S_STOP_LINE = S_STOP2 + 2.6 // 停止线
export const S_SIGNAL2 = S_STOP2 + 9.6 // 礼让斑马线信号灯

/** 路径曲率带来的转向角分量（度） */
export function curveSteer(s) {
  const c0 = centerAt(Math.max(0, s - 2))
  const c1 = centerAt(Math.min(ROUTE_LEN, s + 2))
  let d = Math.atan2(c1.tx, -c1.tz) - Math.atan2(c0.tx, -c0.tz)
  const TAU = Math.PI * 2
  while (d > Math.PI) d -= TAU
  while (d < -Math.PI) d += TAU
  return clamp(d * 57.3 * 1.4, -6, 6)
}
