/**
 * 相机机位计算与阻尼跟随（跟车 / 俯视 / 侧视 / 自由环绕）
 */
import { clamp, lerp } from '../math'
import { laneLat } from '../route'

// 自由环随机位：相机横向限制在中央净空走廊内（行道树 / 建筑之外），避免穿模或遮挡
const FREE_HARD_LIMIT = 9.6 // 行道树冠层内缘约在 ±10.0 m
const SIDE_HARD_LIMIT = 9.4

/**
 * 根据机位与车辆位姿计算期望相机
 * @returns {{ pos: number[], target: number[], fov: number }} fov 为弧度
 */
export function desiredCamera({ camMode, zoom, orbit, pose }) {
  const P = pose.pos
  const T = [pose.tx, 0, pose.tz]
  const R = [pose.rx, 0, pose.rz]
  const z = zoom

  if (camMode === 'follow') {
    const d = 12.6 * z
    const h = 5.15 + (z - 1) * 3.2
    return {
      pos: [P[0] - T[0] * d + R[0] * 0.45, h, P[2] - T[2] * d + R[2] * 0.45],
      target: [P[0] + T[0] * 14, 1.15, P[2] + T[2] * 14],
      fov: (52 * Math.PI) / 180,
    }
  }
  if (camMode === 'top') {
    const d = 23 * z
    const h = 35 * z
    return {
      pos: [P[0] - T[0] * d, h, P[2] - T[2] * d],
      target: [P[0] + T[0] * 6, 0, P[2] + T[2] * 6],
      fov: (44 * Math.PI) / 180,
    }
  }
  if (camMode === 'side') {
    // 相机位于车辆左侧（对向车道一侧），横向距离按车辆所在车道收紧，避免穿入对向行道树
    const d = Math.min(12.6 * z, laneLat(pose.s) + SIDE_HARD_LIMIT)
    const h = 3.9 + (z - 1) * 1.6
    return {
      pos: [P[0] - R[0] * d - T[0] * 0.4, h, P[2] - R[2] * d - T[2] * 0.4],
      target: [P[0] + T[0] * 1.4, 1.1, P[2] + T[2] * 1.4],
      fov: (50 * Math.PI) / 180,
    }
  }
  // free：以车辆为目标的环绕机位
  const r = 10.2 * z
  const yaw = orbit.yaw
  const pitch = clamp(orbit.pitch, -0.02, 1.05)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const horiz = cp * r
  const along = Math.cos(yaw) * horiz
  let aside = Math.sin(yaw) * horiz
  const carLat = laneLat(pose.s)
  // 横向收拢到净空走廊内，避免相机进入行道树 / 建筑
  aside = clamp(aside, -FREE_HARD_LIMIT - carLat, FREE_HARD_LIMIT - carLat)
  return {
    pos: [P[0] + T[0] * along + R[0] * aside, 1.1 + sp * r, P[2] + T[2] * along + R[2] * aside],
    target: [P[0], 1.15, P[2]],
    fov: (46 * Math.PI) / 180,
  }
}

export function createCameraRig() {
  return { pos: [0, 5, 12], target: [0, 1, -10], fov: 0.9, ready: false }
}

/** 阻尼跟随期望相机；首次 / 重置 / 减弱动效时直接吸附 */
export function dampCamera(rig, desired, dt, { snap = false, reducedMotion = false } = {}) {
  if (!rig.ready || snap || reducedMotion) {
    rig.pos = desired.pos.slice()
    rig.target = desired.target.slice()
    rig.fov = desired.fov
    rig.ready = true
    return
  }
  const k = 1 - Math.exp(-Math.min(0.05, Math.max(0, dt)) * 6.5)
  for (let i = 0; i < 3; i++) {
    rig.pos[i] = lerp(rig.pos[i], desired.pos[i], k)
    rig.target[i] = lerp(rig.target[i], desired.target[i], k)
  }
  rig.fov = lerp(rig.fov, desired.fov, k)
}
