/**
 * 遥测读数计算：给定回放时刻 t，输出速度 / 转向 / 航向 / 加速度 / 电量 / 里程 / 经纬度
 */
import { clamp } from './math'
import {
  BASE_LAT, BASE_LON, DURATION, P0, ROUTE_LEN, curveSteer, laneLat, sAtTime, speedAt, vehiclePose,
} from './route'

const DEG = 180 / Math.PI

export function computeTelemetry(t) {
  const s = sAtTime(t)
  const pose = vehiclePose(s)
  const speed = speedAt(t)
  // 中心差分求加速度（m/s²）
  const acc = ((speedAt(Math.min(DURATION, t + 0.25)) - speedAt(Math.max(0, t - 0.25))) / 0.5) / 3.6
  const heading = ((Math.atan2(pose.tx, -pose.tz) * DEG) + 360) % 360
  // 换道引起的横向变化 → 前轮转角近似，再叠加道路曲率分量
  const dLat = (laneLat(Math.min(ROUTE_LEN, s + 1.2)) - laneLat(Math.max(0, s - 1.2))) / 2.4
  const steer = clamp(Math.atan(dLat * 2.1) * DEG * 0.95 + curveSteer(s), -26, 26)

  const dEast = pose.pos[0] - P0[0]
  const dNorth = -(pose.pos[2] - P0[2])
  const lat = BASE_LAT + dNorth / 111320
  const lon = BASE_LON + dEast / (111320 * Math.cos((BASE_LAT * Math.PI) / 180))
  const alt = 12.4 + Math.sin(s / 36) * 0.18
  const battery = 78 - 2 * (s / ROUTE_LEN)
  const mileage = 6.24 + s / 1000
  const hdg = String(Math.round(heading) % 360).padStart(3, '0')

  return {
    s,
    speed,
    speedText: speed.toFixed(1),
    steer,
    steerText: `${steer >= 0 ? '+' : '−'}${Math.abs(steer).toFixed(1)}°`,
    heading,
    headingText: `${hdg}°`,
    hdg,
    acc,
    accText: `${acc >= 0 ? '+' : '−'}${Math.abs(acc).toFixed(1)} m/s²`,
    battery,
    batteryText: `${battery.toFixed(1)}%`,
    mileage,
    mileageText: `${mileage.toFixed(2)} km`,
    lat,
    lon,
    coordsText: `${lat.toFixed(6)}°N · ${lon.toFixed(6)}°E`,
    alt,
    altText: `${alt.toFixed(1)} m`,
  }
}
