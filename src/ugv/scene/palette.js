/**
 * 场景配色与大气参数（夜间城市道路）
 */
export const COLORS = {
  fog: 0x0b1424,
  skyTop: '#03060c',
  skyMid: '#081120',
  skyHorizon: '#0d1728',
  skyGlow: '#16233a',
  asphalt: 0x141c2d,
  sidewalk: 0x243350,
  curb: 0x33455f,
  ground: 0x0d1524,
  lineWhite: 0xe4ecf8,
  lineYellow: 0xf6ba4a,
  cyan: 0x22d3ee,
  orange: 0xff8a1e,
  orangeSoft: 0xff9a3c,
  beacon: 0xff4d4d,
  treeTrunk: 0x2a2a33,
  lampPole: 0x3c4a64,
  lampHead: 0xffe2b0,
  lampGlow: 0xffd39a,
}

export const FOG_DENSITY = 0.0042

// 环境光（半球光：天空 / 地面）
export const HEMI_LIGHT = { sky: 0x3a5a8c, ground: 0x070b14, intensity: 1.25 }
export const DIR_LIGHT = { color: 0x9fc0ff, intensity: 0.6, position: [-60, 90, 40] }
