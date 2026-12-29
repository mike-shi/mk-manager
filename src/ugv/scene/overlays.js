/**
 * 路面叠加层：已行驶轨迹（逐段显示）、规划路径（虚线）、里程节点、感知扇区
 */
import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial,
} from 'three'
import { QuadBatch } from './geometry'
import { COLORS } from './palette'
import { ROUTE_LEN, centerAt, groundPoint, laneLat } from '../route'

const TRAIL_STEP = 1.5
const PERCEPTION_RANGE = 26
const PERCEPTION_HALF = (35 * Math.PI) / 180
const PERCEPTION_SEG = 26

/** 沿行驶路径生成索引化的带状几何（按 s 顺序排列的四边形，可用 drawRange 截断） */
function buildPathStripGeometry(halfWidth, y, step, s0, s1) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step))
  const positions = new Float32Array((n + 1) * 6)
  const indices = []
  for (let i = 0; i <= n; i++) {
    const s = Math.min(s1, s0 + i * step)
    const lat = laneLat(s)
    const a = groundPoint(s, lat - halfWidth, y)
    const b = groundPoint(s, lat + halfWidth, y)
    positions.set(a, i * 6)
    positions.set(b, i * 6 + 3)
    if (i < n) {
      const o = i * 2
      indices.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  return geo
}

function flatMat(color, opacity, additive = false) {
  const params = {
    color, transparent: true, opacity, side: DoubleSide, depthWrite: false, toneMapped: false,
  }
  if (additive) params.blending = AdditiveBlending
  return new MeshBasicMaterial(params)
}

function buildTraveledTrail() {
  const group = new Group()
  const glowGeo = buildPathStripGeometry(0.5, 0.048, TRAIL_STEP, 0, ROUTE_LEN)
  const coreGeo = buildPathStripGeometry(0.14, 0.064, TRAIL_STEP, 0, ROUTE_LEN)
  const glow = new Mesh(glowGeo, flatMat(COLORS.orange, 0.28, true))
  glow.renderOrder = 3
  const core = new Mesh(coreGeo, flatMat(0xff9a3c, 0.95))
  core.renderOrder = 4
  group.add(glow, core)
  const maxQuads = Math.ceil(ROUTE_LEN / TRAIL_STEP)
  return {
    group,
    update(s) {
      const quads = Math.min(maxQuads, Math.max(0, Math.ceil((s - 0.02) / TRAIL_STEP)))
      const count = quads * 6
      glowGeo.setDrawRange(0, count)
      coreGeo.setDrawRange(0, count)
    },
  }
}

function buildPlannedPath() {
  const batch = new QuadBatch()
  const quadEnds = []
  const dash = 2.4
  const period = 4.8
  const half = 0.075
  const y = 0.058
  for (let s = 0; s < ROUTE_LEN; s += period) {
    const s1 = Math.min(ROUTE_LEN, s + dash)
    const la0 = laneLat(s)
    const la1 = laneLat(s1)
    const a = groundPoint(s, la0 - half, y)
    const b = groundPoint(s, la0 + half, y)
    const c = groundPoint(s1, la1 + half, y)
    const d = groundPoint(s1, la1 - half, y)
    batch.quad(a, b, c, d)
    quadEnds.push(s1)
  }
  const geo = batch.toGeometry()
  const mat = flatMat(COLORS.cyan, 0.62)
  const mesh = new Mesh(geo, mat)
  mesh.renderOrder = 3
  const total = quadEnds.length

  function firstIndexAfter(s) {
    let lo = 0
    let hi = total
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (quadEnds[mid] <= s) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  return {
    mesh,
    update(s) {
      const i = firstIndexAfter(s)
      // QuadBatch 使用非索引几何：每四边形 6 个顶点 = 36 个浮点
      geo.setDrawRange(i * 6, (total - i) * 6)
    },
  }
}

function buildStepMarkers() {
  const batch = new QuadBatch()
  const y = 0.072
  const half = 0.16
  for (let s = 24; s < ROUTE_LEN; s += 24) {
    const lat = laneLat(s)
    const a = groundPoint(s - half, lat - half, y)
    const b = groundPoint(s - half, lat + half, y)
    const c = groundPoint(s + half, lat + half, y)
    const d = groundPoint(s + half, lat - half, y)
    batch.quad(a, b, c, d)
  }
  const mesh = new Mesh(batch.toGeometry(), flatMat(COLORS.cyan, 0.5))
  mesh.renderOrder = 3
  return mesh
}

function buildPerception() {
  const group = new Group()
  const y = 0.052
  const apex = [0, y, 1.55]
  const R = PERCEPTION_RANGE

  // 扇形填充
  {
    const pos = []
    const idx = []
    pos.push(...apex)
    for (let i = 0; i <= PERCEPTION_SEG; i++) {
      const a = -PERCEPTION_HALF + (2 * PERCEPTION_HALF * i) / PERCEPTION_SEG
      pos.push(Math.sin(a) * R, y, 1.55 + Math.cos(a) * R)
    }
    for (let i = 1; i <= PERCEPTION_SEG; i++) idx.push(0, i, i + 1)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    const mat = new MeshBasicMaterial({
      color: COLORS.cyan, transparent: true, opacity: 0.055, side: DoubleSide,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    })
    const fan = new Mesh(geo, mat)
    fan.renderOrder = 2
    group.add(fan)
  }

  // 距离弧 + 两条边线（合并为一个批次）
  const addArc = (batch, radius, halfW, from = -PERCEPTION_HALF, to = PERCEPTION_HALF) => {
    const seg = 18
    for (let i = 0; i < seg; i++) {
      const a0 = from + ((to - from) * i) / seg
      const a1 = from + ((to - from) * (i + 1)) / seg
      const p = (a, r) => [Math.sin(a) * r, y + 0.002, 1.55 + Math.cos(a) * r]
      batch.quad(p(a0, radius - halfW), p(a0, radius + halfW), p(a1, radius + halfW), p(a1, radius - halfW))
    }
  }
  const inner = new QuadBatch()
  addArc(inner, 9, 0.07)
  addArc(inner, 17, 0.07)
  // 扇形两条边线
  for (const sign of [-1, 1]) {
    const angle = sign * PERCEPTION_HALF
    const dx = Math.sin(angle)
    const dz = Math.cos(angle)
    const nx = Math.cos(angle) * 0.035 // 法向（横向）
    const nz = -Math.sin(angle) * 0.035
    const p = (r, side) => [dx * r + nx * side, y + 0.002, 1.55 + dz * r + nz * side]
    inner.quad(p(0.6, -1), p(0.6, 1), p(R, 1), p(R, -1))
  }
  const innerMesh = new Mesh(
    inner.toGeometry(),
    new MeshBasicMaterial({ color: COLORS.cyan, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  )
  innerMesh.renderOrder = 2

  const outer = new QuadBatch()
  addArc(outer, R, 0.12)
  const outerMesh = new Mesh(
    outer.toGeometry(),
    new MeshBasicMaterial({ color: COLORS.cyan, transparent: true, opacity: 0.5, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  )
  outerMesh.renderOrder = 2
  group.add(innerMesh, outerMesh)

  return {
    group,
    update(pose) {
      group.position.set(pose.pos[0], 0, pose.pos[2])
      group.rotation.y = Math.atan2(pose.tx, pose.tz)
    },
  }
}

/** 构建路面叠加层，返回 { group, update(s, pose) } */
export function buildRouteOverlays() {
  const group = new Group()
  const trajectory = new Group()
  const traveled = buildTraveledTrail()
  const planned = buildPlannedPath()
  const markers = buildStepMarkers()
  trajectory.add(traveled.group, planned.mesh, markers)
  group.add(trajectory)

  const perception = buildPerception()
  group.add(perception.group)

  return {
    group,
    update(s, pose) {
      traveled.update(s)
      planned.update(s)
      perception.update(pose)
    },
    /** 图层开关：{ trajectory, perception } */
    setVisible(layers) {
      trajectory.visible = !!layers.trajectory
      perception.group.visible = !!layers.perception
    },
  }
}
