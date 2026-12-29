/**
 * 首页（IndexView）模块卡片数据。
 */

// 设计系统色板
export const PALETTE = ['#050810', '#0A0F1C', '#22D3EE', '#FF8A1E', '#22C55E', '#F59E0B', '#EF4444', '#3B82F6']

export const MODULES = [
  {
    num: 'MODULE 01', title: '三维场景可视化', to: '/scene', icon: 'cube',
    desc: '基于 Cesium 的城市级三维底图，集成倾斜摄影、BIM、地形、矢量与实时数据图层。支持视角预设、罗盘导航、坐标拾取、时间轴回放。',
    features: ['图层管理', '视角控制', '坐标拾取', '测量工具', '时间轴'],
  },
  {
    num: 'MODULE 02', title: '无人机 / eVTOL 航迹管理', to: '/trajectory', icon: 'trajectory',
    desc: '实时追踪 47+ 在线目标，支持航迹回放、偏航告警、禁飞区接近告警。机队列表 + 实时遥测 + 电池/信号监控 + 返航控制。',
    features: ['机队列表', '实时遥测', '航迹回放', '偏航告警', '返航控制'],
  },
  {
    num: 'MODULE 03', title: '起降场与基础设施管理', to: '/infrastructure', icon: 'building',
    desc: '204 项设施全生命周期管理：起降场、充电桩、机巢、维护站、气象站。泊位状态、容量环、覆盖分析、24h 起降架次趋势。',
    features: ['设施分类', '泊位状态', '容量分析', '覆盖范围', '设施台账'],
  },
]
