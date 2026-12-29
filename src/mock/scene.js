/**
 * 模块1 · 三维场景可视化 的静态示例数据与场景配置。
 *
 * 约定：
 * - 图层组与地理要素会被交互修改/渲染，用工厂函数返回独立副本；
 * - 底图密钥、3D Tiles / DEM 地址集中在文件顶部，接入真实服务时只改这里；
 * - 所有经纬度均为 WGS84/CGCS2000 经纬度（与天地图底图一致），范围为深圳南山。
 */

// 场景初始相机位置（深圳南山），对应左下角坐标读数基准
export const SCENE_CENTER = [113.9408, 22.5266]
// 演示要素的视觉中心（俯视 / 漫游围绕它取景）
export const SCENE_FOCUS = [113.9408, 22.5525]

// 合规底图：天地图浏览器端密钥（与 maplibr.vue 共用；勿提交公开仓库，商用走后端代理）
export const TIANDITU_TK = '50c74c4881cded63bb10adcba3a65021'

// 真实 3D Tiles 数据地址：留空表示尚未配置，填写 tileset.json 地址即可启用对应图层
export const SCENE_TILESETS = {
  tilt: '', // 倾斜摄影
  bim: '', // BIM 模型
  building: '', // 人工建模
  pointCloud: '', // 点云数据
}

// 真实 DEM 地形服务地址（CesiumTerrainProvider 兼容格式），留空则使用椭球面
export const TERRAIN_URL = ''

// 历史回放时段（本地时间，东八区）：用于底部时间轴与 ADS-B 目标运动
export const PLAYBACK_WINDOW = {
  start: [2026, 8, 16, 14, 32, 8],
  end: [2026, 8, 16, 14, 38, 42],
  startText: '2026-09-16 14:32:08',
  endText: '2026-09-16 14:38:42',
}

// 基础底图图层 key（互斥：同一时刻只显示一种底图）
export const BASE_LAYER_KEYS = ['satellite', 'terrain', 'vector']
// 真实 3D Tiles 图层 key（与 SCENE_TILESETS 对应）
export const MODEL_LAYER_KEYS = ['tilt', 'bim', 'building', 'pointCloud']

export function getLayerGroups() {
  return [
    {
      key: 'base', title: '基础底图', count: 3,
      layers: [
        { key: 'satellite', name: '卫星影像', meta: '天地图 · 影像 + 注记', on: true, icon: 'globe', opacity: 85, hasOpacity: true },
        { key: 'terrain', name: '地形晕渲', meta: '天地图 · 地形', on: false, icon: 'layers' },
        { key: 'vector', name: '矢量地图', meta: '天地图 · 矢量', on: false, icon: 'area' },
      ],
    },
    {
      key: 'models', title: '三维模型', count: 4,
      layers: [
        { key: 'tilt', name: '倾斜摄影', meta: '3D Tiles · 待配置', on: false, icon: 'cube', opacity: 100, hasOpacity: true },
        { key: 'bim', name: 'BIM 模型', meta: '3D Tiles · 待配置', on: false, icon: 'building' },
        { key: 'building', name: '人工建模', meta: '3D Tiles · 待配置', on: false, icon: 'cube' },
        { key: 'pointCloud', name: '点云数据', meta: '3D Tiles · 待配置', on: false, icon: 'eye' },
      ],
    },
    {
      key: 'airspace', title: '空域 & 标注', count: 4,
      layers: [
        { key: 'nofly', name: '禁飞区', meta: '民航局 · 7 区域', on: true, icon: 'area' },
        { key: 'heightlimit', name: '限高区', meta: '120m / 300m', on: true, icon: 'layers' },
        { key: 'temp', name: '临时管制', meta: '2 个进行中', on: false, icon: 'clock' },
        { key: 'poi', name: '兴趣点 POI', meta: '用户标注 · 56', on: true, icon: 'globe' },
      ],
    },
    {
      key: 'realtime', title: '实时数据', count: 2,
      layers: [
        { key: 'adsb', name: 'ADS-B 航迹', meta: '1Hz · 128 目标', on: true, icon: 'trajectory' },
        { key: 'weather', name: '气象数据', meta: '风场 · 5min', on: false, icon: 'station' },
      ],
    },
  ]
}

// 视角预设（只读）
export const VIEW_PRESETS = [
  { key: 'top', name: '俯视', en: 'TOP', icon: 'globe' },
  { key: 'eye', name: '平视', en: 'EYE', icon: 'eye' },
  { key: 'roam', name: '漫游', en: 'ROAM', icon: 'trajectory' },
  { key: 'north', name: '正北', en: 'NORTH', icon: 'compass' },
]

// 地图工具条（只读）
export const TOOLS = [
  { key: 'pan', icon: 'pan', title: '平移' }, { key: 'zoom', icon: 'zoom', title: '缩放' },
  { key: 'rotate', icon: 'rotate', title: '旋转' }, { key: 'ruler', icon: 'ruler', title: '测量距离' },
  { key: 'area', icon: 'area', title: '测量面积' }, { key: 'sight', icon: 'eye', title: '通视分析' },
  { key: 'camera', icon: 'camera', title: '截图' }, { key: 'fullscreen', icon: 'fullscreen', title: '全屏' },
]

// 时间轴上的事件标记（只读）
export const TIMELINE_EVENTS = [
  { left: '18%', type: '' }, { left: '38%', type: 'warn' },
  { left: '62%', type: 'info' }, { left: '81%', type: '' },
]

/* ============================ 地理要素静态数据 ============================ */

function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 禁飞区（7）：红色圆柱体，radius 为水平半径（米），height 为限高（米）
export function getNoFlyZones() {
  return [
    { id: 'nf-1', name: '南山科技园净空区', center: [113.946, 22.5485], radius: 420, height: 300, authority: '民航中南局', reason: '机场净空保护' },
    { id: 'nf-2', name: '后海总部空域', center: [113.956, 22.542], radius: 380, height: 250, authority: '民航中南局', reason: '城市核心区空域' },
    { id: 'nf-3', name: '深圳湾口岸净空区', center: [113.938, 22.5415], radius: 320, height: 200, authority: '口岸管理办', reason: '口岸净空管制' },
    { id: 'nf-4', name: '深圳大学城管制区', center: [113.93, 22.556], radius: 360, height: 300, authority: '公安空管', reason: '重点单位管控' },
    { id: 'nf-5', name: '大冲变电站保护区', center: [113.9525, 22.558], radius: 260, height: 200, authority: '电力公司', reason: '高压设施保护' },
    { id: 'nf-6', name: '前海航油库禁飞区', center: [113.923, 22.545], radius: 300, height: 250, authority: '应急管理局', reason: '危化品设施保护' },
    { id: 'nf-7', name: '高新园临时禁飞区', center: [113.937, 22.5605], radius: 340, height: 250, authority: '民航中南局', reason: '临时活动管制' },
  ]
}

// 限高区（2）：bounds = [west, south, east, north]
export function getHeightLimitZones() {
  return [
    { id: 'hl-1', name: '高新园限高区', limit: 120, bounds: [113.925, 22.551, 113.941, 22.562] },
    { id: 'hl-2', name: '后海超高层限高区', limit: 300, bounds: [113.946, 22.548, 113.962, 22.56] },
  ]
}

// 临时管制区（2）：橙色圆柱体
export function getTempZones() {
  return [
    { id: 'tz-1', name: 'eVTOL 起降场临时管制', center: [113.942, 22.543], radius: 260, height: 150, window: '14:32–14:40' },
    { id: 'tz-2', name: '无人机表演彩排区', center: [113.951, 22.561], radius: 280, height: 200, window: '14:26–14:45' },
  ]
}

export const POI_TYPES = {
  vertiport: { label: '起降场', color: '#22D3EE' },
  inspect: { label: '巡检点', color: '#F59E0B' },
  charge: { label: '充电站', color: '#22C55E' },
  monitor: { label: '监测站', color: '#A78BFA' },
}

// 兴趣点（56）：20 个具名点 + 36 个确定性生成点
export function getPois() {
  const named = [
    ['深圳湾科技生态园', 'vertiport', 113.9482, 22.544],
    ['南山科技园', 'vertiport', 113.9462, 22.5496],
    ['后海总部基地', 'vertiport', 113.9568, 22.546],
    ['深圳大学', 'vertiport', 113.9327, 22.5465],
    ['大冲商务中心', 'vertiport', 113.9525, 22.5552],
    ['深圳湾一号', 'vertiport', 113.9538, 22.5425],
    ['前海嘉里中心', 'vertiport', 113.9252, 22.5488],
    ['腾讯滨海大厦', 'vertiport', 113.9498, 22.5485],
    ['大疆天空之城', 'vertiport', 113.9432, 22.5575],
    ['南山人才公园', 'inspect', 113.947, 22.5418],
    ['南山医院', 'charge', 113.934, 22.5528],
    ['春茧体育馆', 'monitor', 113.9503, 22.541],
    ['世界之窗', 'monitor', 113.9615, 22.5475],
    ['华侨城', 'monitor', 113.9628, 22.5532],
    ['蛇口邮轮母港', 'inspect', 113.9235, 22.5428],
    ['南山书城', 'inspect', 113.9385, 22.5495],
    ['高新园地铁站', 'inspect', 113.9438, 22.5542],
    ['深圳湾公园', 'monitor', 113.9425, 22.5422],
    ['海上世界', 'monitor', 113.9215, 22.5452],
    ['深大附中', 'charge', 113.9368, 22.5585],
  ].map(([name, type, lng, lat], i) => ({
    id: `poi-${i + 1}`, name, type, lng, lat, showLabel: true,
  }))

  const rand = mulberry32(20260916)
  const typeKeys = Object.keys(POI_TYPES)
  const generated = Array.from({ length: 36 }, (_, i) => {
    const type = typeKeys[i % typeKeys.length]
    return {
      id: `poi-${named.length + i + 1}`,
      name: `${POI_TYPES[type].label} #${String(i + 1).padStart(2, '0')}`,
      type,
      lng: +(113.918 + rand() * 0.045).toFixed(5),
      lat: +(22.541 + rand() * 0.023).toFixed(5),
      showLabel: false,
    }
  })
  return [...named, ...generated]
}

export const ADSB_TYPES = {
  aircraft: { label: '通航固定翼', color: '#22D3EE', pixelSize: 7 },
  evtol: { label: 'eVTOL', color: '#F59E0B', pixelSize: 6 },
  drone: { label: '巡检无人机', color: '#22C55E', pixelSize: 5 },
}

// ADS-B 目标（128）：静态起点 + 航向/速度，播放时按回放时钟推算当前位置
export function getAdsbTargets() {
  const rand = mulberry32(20260918)
  const targets = []
  let id = 0

  const push = (type, i, extra) => {
    id += 1
    targets.push({
      id,
      type,
      callsign: extra.callsign,
      lng: +(extra.lng).toFixed(5),
      lat: +(extra.lat).toFixed(5),
      alt: Math.round(extra.alt),
      heading: Math.round(extra.heading) % 360,
      speed: +extra.speed.toFixed(1),
      showLabel: i % 10 === 0,
      ...(extra.meta || {}),
    })
  }

  for (let i = 0; i < 40; i += 1) {
    const corridor = rand() < 0.5 ? 55 + rand() * 40 : 230 + rand() * 40
    push('aircraft', i, {
      callsign: `B-${7000 + i}`,
      lng: 113.91 + rand() * 0.065,
      lat: 22.53 + rand() * 0.045,
      alt: 320 + rand() * 460,
      heading: corridor,
      speed: 22 + rand() * 14,
      meta: { model: 'Cessna 208' },
    })
  }
  for (let i = 0; i < 48; i += 1) {
    push('evtol', i, {
      callsign: `EH-${100 + i}`,
      lng: 113.915 + rand() * 0.055,
      lat: 22.535 + rand() * 0.035,
      alt: 110 + rand() * 120,
      heading: rand() * 360,
      speed: 10 + rand() * 8,
      meta: { model: 'EH216-S' },
    })
  }
  for (let i = 0; i < 40; i += 1) {
    push('drone', i, {
      callsign: `UAV-${200 + i}`,
      lng: 113.918 + rand() * 0.048,
      lat: 22.538 + rand() * 0.028,
      alt: 60 + rand() * 65,
      heading: rand() * 360,
      speed: 6 + rand() * 5,
      meta: { model: 'M300 RTK' },
    })
  }
  return targets
}

// 气象风场（12）：fromDir 为风向来向（度，0=北），dirLabel 为风向中文
export function getWeatherField() {
  const rand = mulberry32(20260919)
  const points = []
  const labels = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风']
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const fromDir = Math.round(30 + rand() * 45)
      points.push({
        id: `wind-${row}-${col}`,
        lng: +(113.921 + col * 0.0122 + rand() * 0.002).toFixed(5),
        lat: +(22.541 + row * 0.0096 + rand() * 0.0015).toFixed(5),
        fromDir,
        dirLabel: labels[Math.round(fromDir / 45) % 8],
        speed: +(4.5 + rand() * 5).toFixed(1),
      })
    }
  }
  return points
}
