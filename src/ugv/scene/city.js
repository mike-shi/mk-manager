/**
 * 城市街景：建筑体块（实例化）、窗灯（实例化）、屋顶航标灯、行道树、路灯与地面光斑
 * 所有实例数据来自 sceneData.js，材质共享，尽量压缩 draw call。
 */
import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace,
  SphereGeometry, Sprite, SpriteMaterial,
} from 'three'
import { SCENE_DATA } from './sceneData'
import { COLORS } from './palette'
import { glowSpriteMaterial, glowTexture, lightPoolTexture } from './textures'

const dummy = new Object3D()

function setInstance(mesh, i, { x, y, z, ry = 0, sx = 1, sy = 1, sz = 1 }) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(0, ry, 0)
  dummy.scale.set(sx, sy, sz)
  dummy.updateMatrix()
  mesh.setMatrixAt(i, dummy.matrix)
}

function srgbColor(r, g, b, k = 1) {
  return new Color().setRGB(Math.min(255, r * k) / 255, Math.min(255, g * k) / 255, Math.min(255, b * k) / 255, SRGBColorSpace)
}

function buildBuildings() {
  const group = new Group()
  const { buildings, windows, beacons } = SCENE_DATA

  // 建筑体块
  const bodyMat = new MeshLambertMaterial({ color: 0xffffff })
  const bodies = new InstancedMesh(new BoxGeometry(1, 1, 1), bodyMat, buildings.length)
  buildings.forEach((b, i) => {
    setInstance(bodies, i, { x: b.x, y: b.y, z: b.z, ry: b.yaw, sx: b.across, sy: b.height, sz: b.along })
    bodies.setColorAt(i, srgbColor(b.color[0] * 255, b.color[1] * 255, b.color[2] * 255))
  })
  bodies.instanceMatrix.needsUpdate = true
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true
  bodies.frustumCulled = false
  group.add(bodies)

  // 窗灯（自发光小平面）
  const winMat = new MeshBasicMaterial({
    color: 0xffffff, toneMapped: false, side: DoubleSide, fog: true,
  })
  const winMesh = new InstancedMesh(new PlaneGeometry(1, 1), winMat, windows.length)
  windows.forEach((w, i) => {
    setInstance(winMesh, i, { x: w.x, y: w.y, z: w.z, ry: w.yaw, sx: w.w, sy: w.h, sz: 1 })
    winMesh.setColorAt(i, srgbColor(w.color[0], w.color[1], w.color[2]))
  })
  winMesh.instanceMatrix.needsUpdate = true
  if (winMesh.instanceColor) winMesh.instanceColor.needsUpdate = true
  winMesh.frustumCulled = false
  group.add(winMesh)

  // 屋顶航标灯
  if (beacons.length) {
    const beaconMat = new MeshBasicMaterial({ color: COLORS.beacon, toneMapped: false })
    const beaconMesh = new InstancedMesh(new SphereGeometry(0.17, 8, 6), beaconMat, beacons.length)
    beacons.forEach((b, i) => setInstance(beaconMesh, i, { x: b.x, y: b.y, z: b.z }))
    beaconMesh.instanceMatrix.needsUpdate = true
    beaconMesh.frustumCulled = false
    group.add(beaconMesh)
  }

  return group
}

function buildTrees() {
  const group = new Group()
  const { trees } = SCENE_DATA
  const trunkMat = new MeshLambertMaterial({ color: COLORS.treeTrunk })
  const trunkMesh = new InstancedMesh(new CylinderGeometry(0.11, 0.16, 1, 6), trunkMat, trees.length)

  const canopyMat = new MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const canopyMesh = new InstancedMesh(new IcosahedronGeometry(1, 1), canopyMat, trees.length)

  const cA = [34, 92, 74]
  const cB = [62, 132, 100]
  trees.forEach((t, i) => {
    const trunkH = t.h * 0.55
    setInstance(trunkMesh, i, { x: t.x, y: 0.12 + trunkH / 2, z: t.z, sy: trunkH })
    setInstance(canopyMesh, i, { x: t.x, y: 0.12 + t.h * 0.76, z: t.z, sx: t.r, sy: t.r * 0.92, sz: t.r })
    const r = cA[0] + (cB[0] - cA[0]) * t.tone
    const g = cA[1] + (cB[1] - cA[1]) * t.tone
    const b = cA[2] + (cB[2] - cA[2]) * t.tone
    canopyMesh.setColorAt(i, srgbColor(r, g, b))
  })
  trunkMesh.instanceMatrix.needsUpdate = true
  canopyMesh.instanceMatrix.needsUpdate = true
  if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true
  trunkMesh.frustumCulled = false
  canopyMesh.frustumCulled = false
  group.add(trunkMesh, canopyMesh)
  return group
}

function buildLamps() {
  const group = new Group()
  const { lamps } = SCENE_DATA
  const n = lamps.length
  const poleMat = new MeshLambertMaterial({ color: COLORS.lampPole })
  const poles = new InstancedMesh(new CylinderGeometry(0.07, 0.1, 1, 6), poleMat, n)
  const arms = new InstancedMesh(new BoxGeometry(1, 1, 1), poleMat, n)
  const headMat = new MeshBasicMaterial({ color: COLORS.lampHead, toneMapped: false, fog: true })
  const heads = new InstancedMesh(new BoxGeometry(1, 1, 1), headMat, n)

  const poolGeo = new PlaneGeometry(1, 1)
  poolGeo.rotateX(-Math.PI / 2)
  const poolMat = new MeshBasicMaterial({
    map: lightPoolTexture(), color: 0xffffff, transparent: true, opacity: 0.55,
    blending: AdditiveBlending, depthWrite: false, fog: true,
  })
  const pools = new InstancedMesh(poolGeo, poolMat, n)
  pools.renderOrder = 1

  const glowMat = new SpriteMaterial({
    ...glowSpriteMaterial(COLORS.lampGlow, 0.5), map: glowTexture(),
  })

  lamps.forEach((l, i) => {
    setInstance(poles, i, { x: l.base[0], y: 0.12 + 3.65, z: l.base[2], sy: 7.3 })
    setInstance(arms, i, { x: l.arm[0], y: l.arm[1], z: l.arm[2], ry: l.yaw, sx: 1.62, sy: 0.07, sz: 0.07 })
    setInstance(heads, i, { x: l.head[0], y: 7.28, z: l.head[2], ry: l.yaw, sx: 0.62, sy: 0.07, sz: 0.2 })
    setInstance(pools, i, { x: l.pool[0], y: l.pool[1], z: l.pool[2], sx: 9.5, sy: 1, sz: 9.5 })

    const sp = new Sprite(glowMat)
    sp.position.set(l.head[0], l.head[1], l.head[2])
    sp.scale.set(3.4, 3.4, 1)
    group.add(sp)
  })
  for (const m of [poles, arms, heads, pools]) {
    m.instanceMatrix.needsUpdate = true
    m.frustumCulled = false
  }
  group.add(poles, arms, heads, pools)
  return group
}

/** 构建整个城市街景（建筑 + 树木 + 路灯），可整体开关 */
export function buildCity() {
  const group = new Group()
  group.add(buildBuildings(), buildTrees(), buildLamps())
  return group
}
