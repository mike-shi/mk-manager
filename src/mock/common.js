/**
 * 跨模块共享的静态配置。
 * 这些值不会被视图修改，直接具名导出即可。
 */

// 历史回放 / 实时追踪的倍速选项
export const PLAYBACK_RATES = ['1x', '2x', '4x', '实时']

// 时间轴刻度（两个模块的回放时间轴一致）
export const TIMELINE_TICKS = ['14:30', '14:32', '14:34', '14:36', '14:38', '14:40']

// 顶栏模块导航（三个模块共用同一顶栏组件）
export const NAV_TABS = [
  { key: 'scene', label: '三维场景', icon: 'cube', to: '/scene' },
  { key: 'trajectory', label: '航迹管理', icon: 'trajectory', to: '/trajectory' },
  { key: 'playback', label: '轨迹回放', icon: 'play', to: '/playback' },
  { key: 'infrastructure', label: '基础设施', icon: 'building', to: '/infrastructure' },
  { key: 'ugv', label: '无人车回放', icon: 'car', to: '/ugv' },
  { key: 'maplibr', label: 'maplibr', icon: 'building', to: '/maplibr', secondary: true },
  // { key: 'mapgeo', label: 'mapgeo', icon: 'building', to: '/mapgeo', secondary: true },
]
