/**
 * 路面道具：施工锥桶、围挡、信号灯
 */
import {
  AdditiveBlending, BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Sprite, SpriteMaterial,
} from 'three'
import { SCENE_DATA } from './sceneData'
import { barrierTexture, glowSpriteMaterial } from './textures'
import { centerAt, groundPoint } from '../route'

function makeGlow(color, scale, opacity = 0.6) {
  const mat = new SpriteMaterial({ ...glowSpriteMaterial(color, opacity) })
  const sp = new Sprite(mat)
  sp.scale.set(scale, scale, 1)
  return sp
}

function buildCones() {
  const group = new Group()
  const orangeMat = new MeshLambertMaterial({ color: 0xff7a1e, emissive: 0x3a1400 })
  const whiteMat = new MeshBasicMaterial({ color: 0xf2f6fc, toneMapped: false, side: DoubleSide })
  const coneGeo = new ConeGeometry(0.26, 0.66, 12)
  const bandGeo = new CylinderGeometry(0.118, 0.138, 0.14, 12, 1, true)
  const baseGeo = new BoxGeometry(0.5, 0.05, 0.5)

  for (const c of SCENE_DATA.cones) {
    const p = groundPoint(c.s, c.lat, 0)
    const g = new Group()
    g.position.set(p[0], 0, p[2])

    const base = new Mesh(baseGeo, orangeMat)
    base.position.y = 0.025
    const cone = new Mesh(coneGeo, orangeMat)
    cone.position.y = 0.38
    const band = new Mesh(bandGeo, whiteMat)
    band.position.y = 0.39

    const glow = makeGlow(0xff9a3c, 1.5, 0.55)
    glow.position.y = 0.82

    g.add(base, cone, band, glow)
    group.add(g)
  }
  return group
}

function buildBarrier() {
  const { barrier } = SCENE_DATA
  const p = groundPoint(barrier.s, barrier.lat, 0)
  const c = centerAt(barrier.s)
  const g = new Group()
  g.position.set(p[0], 0, p[2])
  g.rotation.y = Math.atan2(-c.rz, c.rx)

  const boardMat = new MeshBasicMaterial({ map: barrierTexture(), color: 0xe6e6e6, toneMapped: false })
  const board = new Mesh(new BoxGeometry(1.75, 0.5, 0.07), boardMat)
  board.position.y = 0.78
  const legMat = new MeshLambertMaterial({ color: 0x93a0b4 })
  const legGeo = new BoxGeometry(0.07, 0.62, 0.56)
  const legL = new Mesh(legGeo, legMat)
  legL.position.set(-0.66, 0.31, 0)
  const legR = new Mesh(legGeo, legMat)
  legR.position.set(0.66, 0.31, 0)

  const glow = makeGlow(0xff9a3c, 2.0, 0.35)
  glow.position.set(0, 1.12, 0)

  g.add(board, legL, legR, glow)
  return g
}

function buildSignal(sig) {
  const p = groundPoint(sig.s, sig.side * 7.55, 0.12)
  const c = centerAt(sig.s)
  const g = new Group()
  g.position.set(p[0], p[1], p[2])
  // 灯面朝向来车方向（-T）
  g.rotation.y = Math.atan2(-c.tx, -c.tz)

  const poleMat = new MeshLambertMaterial({ color: 0x44526b })
  const pole = new Mesh(new CylinderGeometry(0.07, 0.09, 3.5, 8), poleMat)
  pole.position.y = 1.75
  const box = new Mesh(new BoxGeometry(0.34, 0.98, 0.24), new MeshLambertMaterial({ color: 0x111826 }))
  box.position.set(0, 3.05, 0)

  const lenses = [
    { color: 0xef4444, y: 3.36, on: sig.state === 'red' },
    { color: 0xf59e0b, y: 3.05, on: false },
    { color: 0x22c55e, y: 2.74, on: sig.state === 'green' },
  ]
  g.add(pole, box)
  const lensGeo = new CircleGeometry(0.095, 16)
  for (const l of lenses) {
    const mesh = new Mesh(lensGeo, new MeshBasicMaterial({
      color: l.on ? l.color : 0x1c2636, toneMapped: false,
    }))
    mesh.position.set(0, l.y, 0.125)
    g.add(mesh)
    if (l.on) {
      const glow = makeGlow(l.color, 1.25, 0.7)
      glow.position.set(0, l.y, 0.3)
      g.add(glow)
      // 灯面被自发光照亮的一小块背景板
      const halo = new Mesh(new PlaneGeometry(0.3, 0.3), new MeshBasicMaterial({
        color: l.color, transparent: true, opacity: 0.22, depthWrite: false, blending: AdditiveBlending,
      }))
      halo.position.set(0, l.y, 0.121)
      g.add(halo)
    }
  }
  return g
}

/** 构建路面道具组 */
export function buildProps() {
  const group = new Group()
  group.add(buildCones(), buildBarrier())
  for (const sig of SCENE_DATA.signals) group.add(buildSignal(sig))
  return group
}
