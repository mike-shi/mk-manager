/**
 * 无人车低模：车身 / 座舱 / 车顶激光雷达 / 尾灯 / 前灯 / 轮组 / 地面光影
 * 局部坐标：+Z 为车头方向，+X 为车身右侧，Y 向上；原点位于车辆中心地面。
 */
import {
  AdditiveBlending, BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PlaneGeometry, RingGeometry, Sprite, SpriteMaterial,
} from 'three'
import { clamp } from '../math'
import { glowTexture, headlightTexture, shadowTexture } from './textures'

function makeMaterials() {
  return {
    body: new MeshLambertMaterial({ color: 0xccd7e6 }),
    skirt: new MeshLambertMaterial({ color: 0x1a2334 }),
    glass: new MeshLambertMaterial({ color: 0x14304c, emissive: 0x06121f }),
    roof: new MeshLambertMaterial({ color: 0xe3ebf5 }),
    dark: new MeshLambertMaterial({ color: 0x0c111a }),
    tail: new MeshBasicMaterial({ color: 0xff8a1e, toneMapped: false }),
    head: new MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false }),
    amber: new MeshBasicMaterial({ color: 0xffb020, toneMapped: false }),
    cyan: new MeshBasicMaterial({ color: 0x35d9f0, toneMapped: false }),
  }
}

function addBox(parent, mat, w, h, d, x, y, z) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}

function makeSprite(mat, x, y, z, sx, sy = sx) {
  const sp = new Sprite(mat)
  sp.position.set(x, y, z)
  sp.scale.set(sx, sy, 1)
  return sp
}

function buildBody(chassis, mats) {
  addBox(chassis, mats.skirt, 1.86, 0.26, 3.72, 0, 0.44, 0)
  addBox(chassis, mats.body, 1.9, 0.82, 3.6, 0, 0.96, 0)
  addBox(chassis, mats.glass, 1.62, 0.42, 2.4, 0, 1.58, -0.35)
  addBox(chassis, mats.roof, 1.58, 0.09, 2.5, 0, 1.845, -0.35)
  addBox(chassis, mats.dark, 1.3, 0.16, 0.05, 0, 0.6, 1.82)
  // 侧裙青色腰线
  addBox(chassis, mats.cyan, 0.02, 0.035, 3.1, 0.955, 1.02, 0)
  addBox(chassis, mats.cyan, 0.02, 0.035, 3.1, -0.955, 1.02, 0)
  // 尾灯（贯穿灯带）与前灯
  addBox(chassis, mats.tail, 1.56, 0.11, 0.06, 0, 1.12, -1.82)
  addBox(chassis, mats.head, 0.38, 0.1, 0.06, 0.62, 0.86, 1.82)
  addBox(chassis, mats.head, 0.38, 0.1, 0.06, -0.62, 0.86, 1.82)
  // 车顶警示灯
  addBox(chassis, mats.amber, 0.36, 0.09, 0.14, 0, 1.935, -1.3)
}

function buildLidar(chassis, mats) {
  const base = new Mesh(new CylinderGeometry(0.17, 0.19, 0.12, 16), mats.dark)
  base.position.set(0, 2.05, 0.55)
  const head = new Mesh(new CylinderGeometry(0.13, 0.14, 0.16, 16), mats.dark)
  head.position.set(0, 2.19, 0.55)
  const lensMat = mats.cyan.clone()
  lensMat.transparent = true
  lensMat.opacity = 0.55
  lensMat.side = DoubleSide
  const lens = new Mesh(new CylinderGeometry(0.135, 0.135, 0.035, 16, 1, true), lensMat)
  lens.position.set(0, 2.2, 0.55)
  chassis.add(base, head, lens)

  // 激光雷达扫描环（贴地扩散，随时间放大淡出）
  const ringMat = new MeshBasicMaterial({
    color: 0x22d3ee, transparent: true, opacity: 0.4, side: DoubleSide,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  })
  const ring = new Mesh(new RingGeometry(0.9, 1.0, 40), ringMat)
  ring.rotation.x = -Math.PI / 2
  ring.position.set(0, 2.16, 0.55)
  ring.renderOrder = 4
  chassis.add(ring)
  return ring
}

function buildLights(chassis) {
  // 前灯光束（贴地楔形，纹理上窄下宽）
  const beamMat = new MeshBasicMaterial({
    map: headlightTexture(), transparent: true, opacity: 0.44, side: DoubleSide,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  })
  for (const x of [0.62, -0.62]) {
    const beam = new Mesh(new PlaneGeometry(2.9, 8.6), beamMat)
    // 贴地 + 水平翻转，使贴图远端指向车头前方（+Z）
    beam.rotation.set(-Math.PI / 2, 0, Math.PI)
    beam.position.set(x, 0.055, 1.78 + 4.2)
    beam.renderOrder = 3
    chassis.add(beam)
  }

  // 车底柔和阴影
  const shadow = new Mesh(
    new PlaneGeometry(2.9, 4.8),
    new MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.62, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.045
  shadow.renderOrder = 2
  chassis.add(shadow)

  // 前后灯光晕
  const headGlowMat = new SpriteMaterial({
    map: glowTexture(), color: 0xfff2dc, transparent: true, opacity: 0.55,
    blending: AdditiveBlending, depthWrite: false,
  })
  chassis.add(makeSprite(headGlowMat, 0.62, 0.86, 1.92, 1.0, 0.85))
  chassis.add(makeSprite(headGlowMat, -0.62, 0.86, 1.92, 1.0, 0.85))

  const tailGlowMat = new SpriteMaterial({
    map: glowTexture(), color: 0xff7a18, transparent: true, opacity: 0.52,
    blending: AdditiveBlending, depthWrite: false,
  })
  chassis.add(makeSprite(tailGlowMat, 0, 1.1, -2.05, 2.8, 1.3))
}

function buildWheels(chassis, mats) {
  const geo = new CylinderGeometry(0.31, 0.31, 0.24, 14)
  for (const x of [0.86, -0.86]) {
    for (const z of [1.18, -1.18]) {
      const w = new Mesh(geo, mats.dark)
      w.rotation.z = Math.PI / 2
      w.position.set(x, 0.33, z)
      chassis.add(w)
    }
  }
}

/**
 * 构建无人车
 * @returns {{ group: Group, setPose: Function, tick: Function }}
 */
export function buildVehicle() {
  const mats = makeMaterials()
  const group = new Group()
  const chassis = new Group()
  group.add(chassis)

  buildBody(chassis, mats)
  const scanRing = buildLidar(chassis, mats)
  buildLights(chassis)
  buildWheels(chassis, mats)

  return {
    group,
    /** 更新车辆位姿（yaw 跟随切线，roll 随转向轻微侧倾） */
    setPose(pose, steerDeg = 0) {
      group.position.set(pose.pos[0], 0, pose.pos[2])
      group.rotation.y = Math.atan2(pose.tx, pose.tz)
      chassis.rotation.z = clamp(-steerDeg * 0.0018, -0.045, 0.045)
    },
    /** 每帧动画：激光雷达扫描环扩散 */
    tick(t) {
      const p = (t * 0.85) % 1
      scanRing.scale.setScalar(0.3 + p * 1.5)
      scanRing.material.opacity = (1 - p) * 0.42
    },
  }
}
