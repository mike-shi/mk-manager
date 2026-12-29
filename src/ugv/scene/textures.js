/**
 * 程序化 Canvas 贴图（全部按需生成并缓存，不依赖外部图片资源）
 */
import {
  AdditiveBlending, CanvasTexture, LinearFilter, SRGBColorSpace, RepeatWrapping,
} from 'three'
import { COLORS } from './palette'

const cache = new Map()

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function toTexture(canvas, { srgb = true, repeat = false } = {}) {
  const tex = new CanvasTexture(canvas)
  if (srgb) tex.colorSpace = SRGBColorSpace
  if (repeat) {
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
  }
  // 标记为模块级缓存资源：场景销毁时不释放，便于再次进入复用
  tex.userData.shared = true
  tex.needsUpdate = true
  return tex
}

function cached(key, factory) {
  if (!cache.has(key)) cache.set(key, factory())
  return cache.get(key)
}

/** 白色径向光晕（用于灯头 / 锥桶 / 车灯光晕 Sprite） */
export function glowTexture() {
  return cached('glow', () => {
    const c = makeCanvas(128, 128)
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.22, 'rgba(255,255,255,0.62)')
    grad.addColorStop(0.55, 'rgba(255,255,255,0.16)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return toTexture(c)
  })
}

/** 路灯光斑（地面暖色圆形渐变） */
export function lightPoolTexture() {
  return cached('pool', () => {
    const c = makeCanvas(128, 128)
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,214,160,0.85)')
    grad.addColorStop(0.35, 'rgba(255,196,130,0.36)')
    grad.addColorStop(0.7, 'rgba(255,180,110,0.08)')
    grad.addColorStop(1, 'rgba(255,170,100,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return toTexture(c)
  })
}

/** 车底柔和阴影 */
export function shadowTexture() {
  return cached('shadow', () => {
    const c = makeCanvas(128, 128)
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,0.85)')
    grad.addColorStop(0.55, 'rgba(0,0,0,0.5)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return toTexture(c)
  })
}

/**
 * 前灯光束贴图：贴图上方为远端（宽、淡），下方为车头（窄、亮）。
 * 画成上宽下窄的梯形并沿纵向渐变衰减，再用径向镂空柔化两侧边缘。
 */
export function headlightTexture() {
  return cached('beam', () => {
    const w = 128
    const h = 256
    const c = makeCanvas(w, h)
    const g = c.getContext('2d')
    // 纵向衰减：近端更亮
    const vg = g.createLinearGradient(0, 0, 0, h)
    vg.addColorStop(0, 'rgba(255,244,220,0.0)')
    vg.addColorStop(0.22, 'rgba(255,240,212,0.16)')
    vg.addColorStop(0.72, 'rgba(255,236,200,0.28)')
    vg.addColorStop(1, 'rgba(255,232,192,0.6)')
    g.fillStyle = vg
    g.beginPath()
    g.moveTo(w * 0.5 - 60, 0)
    g.lineTo(w * 0.5 + 60, 0)
    g.lineTo(w * 0.5 + 9, h)
    g.lineTo(w * 0.5 - 9, h)
    g.closePath()
    g.fill()
    // 两侧与远端柔化
    const hg = g.createRadialGradient(w / 2, h, 8, w / 2, h, w * 0.66)
    hg.addColorStop(0, 'rgba(0,0,0,0)')
    hg.addColorStop(0.34, 'rgba(0,0,0,0.04)')
    hg.addColorStop(0.72, 'rgba(0,0,0,0.4)')
    hg.addColorStop(1, 'rgba(0,0,0,0.98)')
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = hg
    g.fillRect(0, 0, w, h)
    return toTexture(c)
  })
}

/** 施工围挡橙白斜条 */
export function barrierTexture() {
  return cached('barrier', () => {
    const c = makeCanvas(128, 48)
    const g = c.getContext('2d')
    g.fillStyle = '#f2f5fa'
    g.fillRect(0, 0, 128, 48)
    g.fillStyle = '#ff8a1e'
    for (let x = -48; x < 160; x += 32) {
      g.beginPath()
      g.moveTo(x, 48)
      g.lineTo(x + 16, 48)
      g.lineTo(x + 40, 0)
      g.lineTo(x + 24, 0)
      g.closePath()
      g.fill()
    }
    return toTexture(c)
  })
}

/** 天空渐变背景（屏幕空间 2D 贴图） */
export function skyTexture() {
  return cached('sky', () => {
    const c = makeCanvas(4, 256)
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, COLORS.skyTop)
    grad.addColorStop(0.36, COLORS.skyMid)
    grad.addColorStop(0.5, COLORS.skyHorizon)
    grad.addColorStop(0.56, COLORS.skyGlow)
    grad.addColorStop(0.66, '#0e1a2d')
    grad.addColorStop(1, '#0b1424')
    g.fillStyle = grad
    g.fillRect(0, 0, 4, 256)
    const tex = toTexture(c)
    tex.magFilter = LinearFilter
    return tex
  })
}

/** 生成 Sprite 用的叠加发光材质参数（共享贴图） */
export function glowSpriteMaterial(color, opacity = 0.6) {
  return {
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
  }
}
