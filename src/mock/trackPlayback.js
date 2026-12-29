/**
 * 轨迹回放的示例数据。
 * - 轨迹由一组航点经 Catmull-Rom 样条平滑后，按固定步长重采样，得到 1 秒一个的采样点；
 * - 禁飞区以「圆心 + 半径（米）」描述，由视图层转成多边形绘制。
 * 坐标系为 WGS84 / CGCS2000 经纬度，与天地图底图一致。
 */

const EARTH_RADIUS = 6371008.8
const toRad = (deg) => (deg * Math.PI) / 180

/** 两点间球面距离（米） */
export function distanceMeters(a, b) {
  const dLat = toRad(b[1] - a[1])
  const dLon = toRad(b[0] - a[0])
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(s))
}

/** a → b 的方位角（度，正北为 0，顺时针） */
export function bearingDegrees(a, b) {
  const y = Math.sin(toRad(b[0] - a[0])) * Math.cos(toRad(b[1]))
  const x =
    Math.cos(toRad(a[1])) * Math.sin(toRad(b[1])) -
    Math.sin(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.cos(toRad(b[0] - a[0]))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

/** 生成以 center 为圆心、radius 为半径（米）的圆多边形 */
export function circlePolygon(center, radius, steps = 96) {
  const ring = []
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2
    const dLat = (radius * Math.cos(theta)) / EARTH_RADIUS
    const dLng = (radius * Math.sin(theta)) / (EARTH_RADIUS * Math.cos(toRad(center[1])))
    ring.push([center[0] + (dLng * 180) / Math.PI, center[1] + (dLat * 180) / Math.PI])
  }
  return { type: 'Polygon', coordinates: [ring] }
}

// 示例航线航点（北京城西南 → 西 → 北 → 东北）
const WAYPOINTS = [
  [116.378, 39.866],
  [116.356, 39.89],
  [116.322, 39.908],
  [116.301, 39.938],
  [116.304, 39.962],
  [116.323, 39.981],
  [116.356, 39.991],
  [116.3915, 39.9925],
  [116.414, 39.978],
]

function densePath(points, steps = 240) {
  const out = []
  const cr = (a, b, c, d, t) => {
    const t2 = t * t
    const t3 = t2 * t
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  }
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(i + 2, points.length - 1)]
    for (let j = i === 0 ? 0 : 1; j <= steps; j++) {
      const t = j / steps
      out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)])
    }
  }
  return out
}

/**
 * 生成轨迹采样：每秒一个点，约 14 m/s。
 * 返回 [{ t, coords:[lng, lat], heading, speed, alt }]
 */
export function buildTrackSamples() {
  const dense = densePath(WAYPOINTS)
  const step = 14
  const coords = [dense[0]]
  let carry = 0
  for (let i = 1; i < dense.length; i++) {
    let seg = distanceMeters(dense[i - 1], dense[i])
    while (carry + seg >= step) {
      const need = step - carry
      const r = need / seg
      coords.push([
        dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * r,
        dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * r,
      ])
      seg -= need
      carry = 0
    }
    carry += seg
  }
  return coords.map((c, k) => ({
    t: k,
    coords: c,
    heading: bearingDegrees(coords[Math.max(k - 1, 0)], coords[Math.min(k + 1, coords.length - 1)]),
    speed: +(13 + 2 * Math.sin(k / 140) + Math.sin(k / 37)).toFixed(1),
    alt: Math.round(110 + 25 * Math.sin(k / 90) + 8 * Math.sin(k / 23)),
  }))
}

/** 航线经纬度范围，供地图自适应视野 */
export const TRACK_BOUNDS = WAYPOINTS.reduce(
  (b, c) => [[Math.min(b[0][0], c[0]), Math.min(b[0][1], c[1])], [Math.max(b[1][0], c[0]), Math.max(b[1][1], c[1])]],
  [[Infinity, Infinity], [-Infinity, -Infinity]]
)

/** 默认禁飞区（工厂函数，返回独立副本）。A 位于航线途中，B 在航线南侧。 */
export function getNoFlyZones() {
  return [
    { id: 'nf-a', name: '禁飞区 A', center: [116.304, 39.948], radius: 1600 },
    { id: 'nf-b', name: '禁飞区 B', center: [116.362, 39.912], radius: 2000 },
  ]
}
