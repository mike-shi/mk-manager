/**
 * 场景几何辅助：平面四边形批量合并 + 沿路带状几何
 * 所有地面标线 / 带状体共享同一套「沿弧长 s 采样」逻辑，减少 draw call。
 */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh } from 'three'
import { centerAt, groundPoint } from '../route'

/** 把局部 +X 对齐到道路右法向 R 的 Y 轴旋转角（局部 +Z 则指向 -T） */
export function yawAt(s) {
  const c = centerAt(s)
  return Math.atan2(-c.rz, c.rx)
}

/** 水平面片批量构建器：正常朝向 +Y，输出非索引三角形 */
export class QuadBatch {
  constructor() {
    this.pos = []
    this.norm = []
    this.uv = []
  }

  get quadCount() {
    return this.pos.length / 18
  }

  _v(p, u, v) {
    this.pos.push(p[0], p[1], p[2])
    this.norm.push(0, 1, 0)
    this.uv.push(u, v)
  }

  quad(a, b, c, d) {
    this._v(a, 0, 0)
    this._v(b, 1, 0)
    this._v(c, 1, 1)
    this._v(a, 0, 0)
    this._v(c, 1, 1)
    this._v(d, 0, 1)
  }

  tri(a, b, c) {
    this._v(a, 0, 0)
    this._v(b, 1, 0)
    this._v(c, 0.5, 1)
  }

  toGeometry() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('normal', new Float32BufferAttribute(this.norm, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geo.computeBoundingSphere()
    return geo
  }

  /** 直接用材质生成 Mesh（双面，适合地面标线） */
  toMesh(material) {
    const mat = material.clone()
    mat.side = DoubleSide
    mat.depthWrite = false
    return new Mesh(this.toGeometry(), mat)
  }
}

/** 沿路线生成一条等宽/变宽带状面片（latA→latB 为横向区间） */
export function addRibbon(batch, s0, s1, latA, latB, y = 0, step = 2) {
  if (s1 <= s0) return
  const n = Math.max(1, Math.ceil((s1 - s0) / step))
  const ds = (s1 - s0) / n
  for (let i = 0; i < n; i++) {
    const sa = s0 + i * ds
    const sb = sa + ds
    const a = groundPoint(sa, latA, y)
    const b = groundPoint(sa, latB, y)
    const c = groundPoint(sb, latB, y)
    const d = groundPoint(sb, latA, y)
    batch.quad(a, b, c, d)
  }
}

/** 虚线带：每 dash 米一段、间隔 gap 米 */
export function addDashedRibbon(batch, s0, s1, latA, latB, y, dash = 4, gap = 6, step = 2) {
  const period = dash + gap
  for (let s = s0; s < s1; s += period) {
    addRibbon(batch, s, Math.min(s + dash, s1), latA, latB, y, step)
  }
}
