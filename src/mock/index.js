/**
 * Mock 数据层统一出口。
 *
 * 设计约定：
 * - 视图只从这里导入数据，不直接依赖具体数据文件；
 * - 会被用户交互修改的列表数据以 getXxx() 工厂形式提供（每次返回独立副本）；
 * - 不会被修改的配置以 UPPER_SNAKE 常量形式导出；
 * - 接入真实后端时，只需将这里的实现换成 API 请求，视图层无需改动。
 */

// 跨模块共享配置
export { PLAYBACK_RATES, TIMELINE_TICKS, NAV_TABS } from './common'

// 首页模块卡片
export { MODULES, PALETTE } from './indexPage'

// 模块1 · 三维场景
export {
  SCENE_CENTER, SCENE_FOCUS, TIANDITU_TK, SCENE_TILESETS, TERRAIN_URL,
  PLAYBACK_WINDOW, BASE_LAYER_KEYS, MODEL_LAYER_KEYS,
  getLayerGroups, VIEW_PRESETS, TOOLS, TIMELINE_EVENTS,
  getNoFlyZones as getSceneNoFlyZones, getHeightLimitZones, getTempZones,
  getPois, POI_TYPES, getAdsbTargets, ADSB_TYPES, getWeatherField,
} from './scene'

// 模块2 · 航迹管理
export {
  getFlying, getStandby, FLEET_FILTERS,
  TELEMETRY, TRACK_SEGMENTS, ALERTS,
} from './trajectory'

// 模块2 · 轨迹回放（MapLibre 版）
export {
  buildTrackSamples, getNoFlyZones, TRACK_BOUNDS,
  distanceMeters, bearingDegrees, circlePolygon,
} from './trackPlayback'

// 模块3 · 基础设施
export {
  getTypes, INFRA_ITEMS, SLOTS, COVERAGE, COVERAGE_LABELS,
  BASE_INFO, TABLE_DATA, TABLE_COLUMNS,
} from './infrastructure'
