/**
 * 无人车回放模块的界面配置（机位 / 图层 / 倍速 / 车辆信息）
 */
export const CAM_MODES = [
  { key: 'follow', name: '跟车', en: 'FOLLOW', icon: 'follow', label: 'CAM 02 · 跟车视角' },
  { key: 'top', name: '俯视', en: 'TOP', icon: 'topview', label: 'CAM 07 · 俯视全局' },
  { key: 'side', name: '侧视', en: 'SIDE', icon: 'sideview', label: 'CAM 04 · 侧向观察' },
  { key: 'free', name: '自由', en: 'ORBIT', icon: 'orbit', label: 'CAM 01 · 自由视角' },
]

export const CAM_LABELS = Object.fromEntries(CAM_MODES.map((m) => [m.key, m.label]))

// 各机位的缩放档位范围
export const ZOOM_RANGE = {
  follow: [0.62, 1.6],
  top: [0.7, 1.45],
  side: [0.7, 1.45],
  free: [0.72, 1.18],
}

export const RATES = [
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 4, label: '4×' },
]

export const LAYER_DEFS = [
  { key: 'lanes', name: '车道线与标线', meta: '双向四车道 · 斑马线 · 导向箭头', icon: 'lane' },
  { key: 'trajectory', name: '行驶轨迹', meta: '已行驶轨迹 · 规划路径', icon: 'route' },
  { key: 'perception', name: '感知范围', meta: '前向 26 m · ±35° 扇区', icon: 'radar' },
  { key: 'events', name: '事件标注', meta: '起点 · 终点 · 6 个事件点', icon: 'pin' },
  { key: 'buildings', name: '城市建筑', meta: '程序化低模 · 夜景窗灯', icon: 'building' },
  { key: 'grid', name: '辅助网格', meta: '10 m 地面参考网格', icon: 'grid' },
]

export const DEFAULT_LAYERS = {
  lanes: true,
  trajectory: true,
  perception: true,
  events: true,
  buildings: true,
  grid: false,
}

export const VEHICLE = {
  id: 'UGV-014',
  model: 'L4 无人配送车 · 载重 500 kg',
  task: '#T-2048',
  route: '园区环线 A → B',
  date: '2026-09-16',
  distance: '0.72',
  avgSpeed: '13.0',
}

export const LEGEND = [
  { kind: 'success', label: '任务节点' },
  { kind: 'warning', label: '减速 / 让行' },
  { kind: 'orange', label: '变道避让' },
  { kind: 'info', label: '恢复车道' },
]
