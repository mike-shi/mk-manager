/**
 * 通用数学与格式化工具（无人车回放模块内部使用）
 */
export const TAU = Math.PI * 2

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, k) => a + (b - a) * k

/** 0..1 平滑曲线 */
export const smooth = (k) => {
  const x = clamp(k, 0, 1)
  return x * x * (3 - 2 * x)
}

export const smoothstep = (a, b, x) => (a === b ? (x >= b ? 1 : 0) : smooth((x - a) / (b - a)))

/** 确定性伪随机数（seed 相同则序列相同） */
export function mulberry32(seed) {
  let a = seed | 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 秒 → HH:MM:SS */
export function fmtClock(sec) {
  const s = Math.floor(((sec % 86400) + 86400) % 86400)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

/** 秒 → M:SS */
export function fmtDur(sec) {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
