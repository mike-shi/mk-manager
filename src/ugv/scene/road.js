/**
 * 道路与标线：沥青路面、人行道与路缘、双黄线、车道虚线、导向箭头、斑马线、停止线、参考网格
 */
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
} from 'three'
import { QuadBatch, addDashedRibbon, addRibbon } from './geometry'
import { COLORS } from './palette'
import {
  EDGE_LINE, ROAD_HALF, S_CROSS1, S_CROSS2, S_MAX, S_MIN, S_STOP_LINE,
  SIDEWALK_IN, SIDEWALK_OUT, groundPoint,
} from '../route'

function meshFromBatch(batch, color, opacity, { blending } = {}) {
  const mat = new MeshBasicMaterial({
    color, transparent: true, opacity, side: DoubleSide, depthWrite: false, blending,
  })
  return new Mesh(batch.toGeometry(), mat)
}

function addCrosswalk(batch, sCenter) {
  for (let i = 0; i < 12; i++) {
    const lat = -6.6 + i * 1.1
    addRibbon(batch, sCenter - 2.2, sCenter + 2.2, lat, lat + 0.55, 0.025, 1.1)
  }
}

function addArrow(batch, s0, lat, dir, y = 0.027) {
  const pt = (ds, dl) => groundPoint(s0 + ds * dir, lat + dl, y)
  const shaftHalf = 0.16
  const headHalf = 0.46
  batch.quad(pt(0, -shaftHalf), pt(0, shaftHalf), pt(1.5, shaftHalf), pt(1.5, -shaftHalf))
  batch.tri(pt(1.5, -headHalf), pt(1.5, headHalf), pt(2.6, 0))
}

function buildMarkings() {
  const group = new Group()
  const white = new QuadBatch()
  const yellow = new QuadBatch()

  // 边线（实线）
  addRibbon(white, S_MIN, S_MAX, -EDGE_LINE - 0.08, -EDGE_LINE + 0.08, 0.022, 2)
  addRibbon(white, S_MIN, S_MAX, EDGE_LINE - 0.08, EDGE_LINE + 0.08, 0.022, 2)
  // 车道分界虚线（4 m 实 + 6 m 空）
  addDashedRibbon(white, S_MIN, S_MAX, 3.5, 3.6, 0.022, 4, 6)
  addDashedRibbon(white, S_MIN, S_MAX, -3.6, -3.5, 0.022, 4, 6)
  // 斑马线与停止线
  addCrosswalk(white, S_CROSS1)
  addCrosswalk(white, S_CROSS2)
  addRibbon(white, S_STOP_LINE - 0.2, S_STOP_LINE + 0.2, 0.3, 6.7, 0.025, 0.4)
  // 导向箭头（同向车道向前，对向车道向后）
  for (const s of [S_CROSS1 - 34, S_STOP_LINE - 30]) {
    addArrow(white, s, 1.75, 1)
    addArrow(white, s, 5.25, 1)
  }
  for (const s of [S_CROSS1 + 32, S_STOP_LINE + 30]) {
    addArrow(white, s, -1.75, -1)
    addArrow(white, s, -5.25, -1)
  }

  // 双黄线（中心线两侧各一条）
  addRibbon(yellow, S_MIN, S_MAX, -0.24, -0.1, 0.022, 2)
  addRibbon(yellow, S_MIN, S_MAX, 0.1, 0.24, 0.022, 2)

  const whiteMesh = meshFromBatch(white, COLORS.lineWhite, 0.78)
  whiteMesh.renderOrder = 2
  const yellowMesh = meshFromBatch(yellow, COLORS.lineYellow, 0.86)
  yellowMesh.renderOrder = 2
  group.add(whiteMesh, yellowMesh)
  return group
}

function buildGrid() {
  const y = 0.036
  const pts = []
  const push = (a, b) => pts.push(a[0], a[1], a[2], b[0], b[1], b[2])
  const s0 = Math.ceil(S_MIN / 10) * 10
  for (let s = s0; s <= S_MAX; s += 10) {
    push(groundPoint(s, -24, y), groundPoint(s, 24, y))
  }
  for (const lat of [-20, -10, 0, 10, 20]) {
    for (let s = s0; s < S_MAX; s += 10) {
      push(groundPoint(s, lat, y), groundPoint(s + 10, lat, y))
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pts, 3))
  const mat = new LineBasicMaterial({ color: 0x3d6fa8, transparent: true, opacity: 0.34, depthWrite: false })
  const lines = new LineSegments(geo, mat)
  lines.renderOrder = 3
  return lines
}

function buildSurface() {
  const group = new Group()

  // 大地底面（盖住建筑与道路之间的缝隙）
  const ground = new Mesh(
    new PlaneGeometry(1400, 1500),
    new MeshLambertMaterial({ color: COLORS.ground }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, -0.04, -S_MAX / 2 + 20)
  group.add(ground)

  const asphalt = new QuadBatch()
  addRibbon(asphalt, S_MIN, S_MAX, -ROAD_HALF, ROAD_HALF, 0, 2)
  const roadMesh = new Mesh(
    asphalt.toGeometry(),
    new MeshLambertMaterial({ color: COLORS.asphalt, side: DoubleSide }),
  )
  group.add(roadMesh)

  const sidewalk = new QuadBatch()
  addRibbon(sidewalk, S_MIN, S_MAX, SIDEWALK_IN, SIDEWALK_OUT, 0.12, 3)
  addRibbon(sidewalk, S_MIN, S_MAX, -SIDEWALK_OUT, -SIDEWALK_IN, 0.12, 3)
  // 路缘石
  addRibbon(sidewalk, S_MIN, S_MAX, SIDEWALK_IN - 0.12, SIDEWALK_IN + 0.1, 0.13, 3)
  addRibbon(sidewalk, S_MIN, S_MAX, -SIDEWALK_IN - 0.1, -SIDEWALK_IN + 0.12, 0.13, 3)
  const walkMesh = new Mesh(
    sidewalk.toGeometry(),
    new MeshLambertMaterial({ color: COLORS.sidewalk, side: DoubleSide }),
  )
  group.add(walkMesh)

  // 建筑前区（人行道外沿与建筑退线之间的铺装带）
  const frontage = new QuadBatch()
  addRibbon(frontage, S_MIN, S_MAX, SIDEWALK_OUT, 17, 0.05, 3)
  addRibbon(frontage, S_MIN, S_MAX, -17, -SIDEWALK_OUT, 0.05, 3)
  const frontMesh = new Mesh(
    frontage.toGeometry(),
    new MeshLambertMaterial({ color: 0x17233a, side: DoubleSide }),
  )
  group.add(frontMesh)

  return group
}

/** 构建道路：返回 { group, markings, grid }；markings 与 grid 可独立开关 */
export function buildRoad() {
  const group = new Group()
  group.add(buildSurface())
  const markings = buildMarkings()
  const grid = buildGrid()
  group.add(markings, grid)
  return { group, markings, grid }
}
