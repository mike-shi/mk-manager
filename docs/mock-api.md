# Mock 数据层与真实 API 接口清单

> 项目：vue-search · HighLower 低空管理平台可视化原型  
> 更新：2026-12-18

## 1. 概述

### 1.1 本文档解决什么

当前三个模块的展示数据全部来自 `src/mock/`，尚无后端。本文档做两件事：

1. 盘点 mock 层现有的**全部接口**（导出函数 / 常量）、数据结构与消费方，作为前端现状基线；
2. 给出对接真实后端时**建议的 REST API 清单**及逐项映射，使后端可按此实现、前端可逐项替换，而视图层无需改动。

### 1.2 分层约定

- 视图只从 `src/mock/index.js`（统一出口）导入数据，不直接引用具体数据文件。
- **可变数据**（交互会修改的列表，如图层开关、机队选中、设施类型 active）用 `getXxx()` 工厂函数，每次返回全新对象，避免多组件实例共享引用造成状态串扰。
- **只读配置**用 `UPPER_SNAKE` 具名常量导出。
- 接入真实 API 时只替换 mock 层实现，视图与样式层保持不变。

### 1.3 目录结构

```
src/mock/
├── index.js            统一出口，视图唯一导入源
├── common.js           跨模块配置（倍速 / 时间轴刻度 / 顶栏导航）
├── indexPage.js        首页模块卡片、设计系统色板
├── scene.js           模块1 三维场景
├── trajectory.js      模块2 航迹管理
└── infrastructure.js  模块3 基础设施
```

---

## 2. Mock 层接口清单

数据结构列中的类型名定义见第 3 节。

### 2.1 公共配置 `common.js`

| 导出名 | 类型 | 数据结构 | 消费方 | 说明 |
|---|---|---|---|---|
| `PLAYBACK_RATES` | 常量 | `string[]` | SceneView、TrajectoryView | 回放倍速 `['1x','2x','4x','实时']` |
| `TIMELINE_TICKS` | 常量 | `string[]` | SceneView、TrajectoryView | 时间轴刻度（两模块共用） |
| `NAV_TABS` | 常量 | `NavTab[]` | AppTopBar | 顶栏模块导航 |

### 2.2 首页 `indexPage.js`

| 导出名 | 类型 | 数据结构 | 消费方 | 说明 |
|---|---|---|---|---|
| `MODULES` | 常量 | `ModuleCard[]` | IndexView | 三张模块卡片 |
| `PALETTE` | 常量 | `string[]` | IndexView | 设计系统色板 |

### 2.3 模块1 · 三维场景 `scene.js`

| 导出名 | 类型 | 数据结构 | 消费方 | 说明 |
|---|---|---|---|---|
| `getLayerGroups()` | 工厂函数 | `LayerGroup[]` | SceneView | 图层树（4 组 13 层），开关/透明度可交互修改 |
| `VIEW_PRESETS` | 常量 | `ViewPreset[]` | SceneView | 俯视 / 平视 / 漫游 / 正北 |
| `TOOLS` | 常量 | `MapTool[]` | SceneView | 地图工具条 8 项 |
| `TIMELINE_EVENTS` | 常量 | `TimelineEvent[]` | SceneView | 时间轴告警/预警/事件标记 |
| `TIMELINE_TICKS` | 见 2.1 | — | SceneView | 经统一出口转发 |

### 2.4 模块2 · 航迹管理 `trajectory.js`

| 导出名 | 类型 | 数据结构 | 消费方 | 说明 |
|---|---|---|---|---|
| `getFlying()` | 工厂函数 | `Drone[]` | TrajectoryView | 飞行中机队 4 项 |
| `getStandby()` | 工厂函数 | `Drone[]` | TrajectoryView | 待飞机队 3 项 |
| `FLEET_FILTERS` | 常量 | `FleetFilter[]` | TrajectoryView | 全部/在线/告警/离线 及计数 |
| `TELEMETRY` | 常量 | `Telemetry[]` | TrajectoryView | 6 项实时遥测 |
| `TRACK_SEGMENTS` | 常量 | `TrackSegment[]` | TrajectoryView | 实时/计划/历史航迹段 |
| `ALERTS` | 常量 | `Alert[]` | TrajectoryView | 底部告警列表 4 项 |
| `PLAYBACK_RATES` | 见 2.1 | — | TrajectoryView | 经统一出口转发 |

### 2.5 模块3 · 基础设施 `infrastructure.js`

| 导出名 | 类型 | 数据结构 | 消费方 | 说明 |
|---|---|---|---|---|
| `getTypes()` | 工厂函数 | `InfraType[]` | InfrastructureView | 6 类设施及数量，active 可切换 |
| `INFRA_ITEMS` | 常量 | `InfraItem[]` | InfrastructureView | 左栏设施列表 6 项（含一个分组标题项） |
| `SLOTS` | 常量 | `Slot[]` | InfrastructureView | 12 个泊位状态网格 |
| `COVERAGE` | 常量 | `number[]` | InfrastructureView | 24h 起降架次数值（0-100 相对高度） |
| `COVERAGE_LABELS` | 常量 | `string[]` | InfrastructureView | 柱状图 X 轴刻度 |
| `BASE_INFO` | 常量 | `BaseInfo[]` | InfrastructureView | 设施基础信息 6 项 |
| `TABLE_DATA` | 常量 | `InfraRow[]` | InfrastructureView | 底部设施清单表格 6 行 |
| `TABLE_COLUMNS` | 常量 | `TableColumn[]` | InfrastructureView | antd Table 列定义（含 sorter 函数） |

---

## 3. 数据结构定义

以下为便于后端对齐的 TypeScript 风格描述（项目实际为 JS，按同名字段实现即可）。

```ts
// 公共
type NavTab      = { key: string; label: string; icon: string; to: string }
type ModuleCard  = { num: string; title: string; to: string; icon: string;
                     desc: string; features: string[] }

// 模块1
type Layer = { name: string; meta: string; on: boolean; icon: string;
               opacity?: number; hasOpacity?: boolean }
type LayerGroup   = { title: string; count: number; layers: Layer[] }
type ViewPreset   = { name: string; en: string; icon: string }
type MapTool      = { key: string; icon: string; title: string }
type TimelineEvent= { left: string; type: '' | 'warn' | 'info' }  // left 为百分比定位

// 模块2
type Drone        = { name: string; status: string; color: string; meta: string;
                      badge: 'success'|'danger'|'warning'|'info'|'muted'; selected: boolean }
type FleetFilter  = { label: string; count: number }
type Telemetry    = { label: string; val: string; unit: string; warn?: boolean }
type TrackSegment = { name: string; meta: string; time: string; color: string; selected: boolean }
type Alert        = { name: string; text: string; time: string; dot: string }  // dot 为 CSS 变量

// 模块3
type InfraType = { name: string; cnt: string; icon: string; active: boolean }
type InfraItem = { name: string; badge: string; badgeText: string; meta: string;
                   icon: string; color: string; selected: boolean;
                   status?: string; badgeStatus?: string; group?: string }
type Slot      = { n: string; s: 'occupied' | 'idle' | 'maint' }
type BaseInfo  = { k: string; v: string; mono: boolean }
type InfraRow  = { key: string; id: string; name: string; type: string; status: string;
                   statusColor: string; slots: string; rate: string; rateColor: string;
                   cover: string; takeoff: string; area: string; selected: boolean }
```

> 注意：`Alert.dot`、`TrackSegment.color` 存的是 CSS 变量字符串（如 `var(--danger)`）。接真实 API 时建议后端返回语义枚举（`danger`/`warning`/`info`），由前端映射成样式，避免后端耦合 UI 实现。

---

## 4. 真实 API 接口清单（建议）

基地址约定：`/api`。响应统一为 `{ code: 0, data: ... }`（`code !== 0` 时前端提示错误）。

### 4.1 公共与首页

| 方法 | 路径 | 参数 | 响应 `data` | 对应 mock |
|---|---|---|---|---|
| GET | `/api/modules` | — | `ModuleCard[]` | `MODULES` |
| GET | `/api/navigation` | — | `NavTab[]` | `NAV_TABS` |
| GET | `/api/playback/rates` | — | `string[]` | `PLAYBACK_RATES` |

> `TIMELINE_TICKS`、`PALETTE` 属纯 UI 配置，建议保留在前端常量，不必提供接口。

### 4.2 模块1 · 三维场景

| 方法 | 路径 | 参数 | 响应 `data` | 对应 mock |
|---|---|---|---|---|
| GET | `/api/scene/layers` | — | `LayerGroup[]` | `getLayerGroups()` |
| GET | `/api/scene/view-presets` | — | `ViewPreset[]` | `VIEW_PRESETS` |
| GET | `/api/scene/tools` | — | `MapTool[]` | `TOOLS` |
| GET | `/api/scene/timeline/events` | `from`,`to`（时间范围） | `TimelineEvent[]` | `TIMELINE_EVENTS` |
| GET | `/api/scene/coordinate` | `lng`,`lat` | `{ lng, lat, alt, scale }` | 模板硬编码，见第 7 节 |
| GET | `/api/scene/playback/status` | — | `{ start, end, progress, fps, renderMs }` | 模板硬编码，见第 7 节 |

> 图层开关与透明度属于用户设置，另需 `PUT /api/scene/layers/{id}`（body: `{ on, opacity }`）保存状态。

### 4.3 模块2 · 航迹管理

| 方法 | 路径 | 参数 | 响应 `data` | 对应 mock |
|---|---|---|---|---|
| GET | `/api/fleet` | `status`: `flying`/`standby` | `Drone[]` | `getFlying()` / `getStandby()` |
| GET | `/api/fleet/filters` | — | `FleetFilter[]` | `FLEET_FILTERS` |
| GET | `/api/drone/{id}/telemetry` | — | `Telemetry[]` | `TELEMETRY` |
| GET | `/api/drone/{id}/track-segments` | — | `TrackSegment[]` | `TRACK_SEGMENTS` |
| GET | `/api/alerts` | `level`,`limit` | `Alert[]` | `ALERTS` |
| GET | `/api/alerts/latest` | — | `Alert` | 告警浮条硬编码文案 |
| POST | `/api/drone/{id}/return` | — | `{ accepted: boolean }` | 「返航」按钮动作 |

> 遥测要求 1Hz 实时刷新。若用轮询，`GET /api/drone/{id}/telemetry` 每秒请求一次；若用 WebSocket，建议端点 `WS /ws/drone/{id}/telemetry`，与轮询接口返回同结构。

### 4.4 模块3 · 基础设施

| 方法 | 路径 | 参数 | 响应 `data` | 对应 mock |
|---|---|---|---|---|
| GET | `/api/infrastructure/types` | — | `InfraType[]` | `getTypes()` |
| GET | `/api/infrastructure/items` | `type` | `InfraItem[]` | `INFRA_ITEMS` |
| GET | `/api/infrastructure` | `type`,`status`,`page`,`pageSize` | `{ list: InfraRow[], total: number }` | `TABLE_DATA` |
| GET | `/api/infrastructure/stats` | — | `{ normal, busy, fault, total }` | 概览 186/14/4/204（模板硬编码） |
| GET | `/api/infrastructure/{id}` | — | `{ item: InfraItem, baseInfo: BaseInfo[], capacity: { used, total, occupied, idle, maint, rate } }` | `BASE_INFO` + 容量环硬编码 |
| GET | `/api/infrastructure/{id}/slots` | — | `Slot[]` | `SLOTS` |
| GET | `/api/infrastructure/{id}/takeoffs` | `range=24h` | `{ labels: string[], values: number[], total: number }` | `COVERAGE` + `COVERAGE_LABELS` |
| POST | `/api/infrastructure` | 设施表单 | `{ id }` | 「新增设施」按钮动作 |

> `TABLE_COLUMNS` 是 antd Table 前端列配置（含排序函数），属于视图层，不提供接口。

---

## 5. Mock ↔ API 映射总表

| mock 导出 | 类型 | 真实 API | 替换方式 |
|---|---|---|---|
| `MODULES` | 常量 | GET `/api/modules` | 异步加载后赋值 |
| `NAV_TABS` | 常量 | GET `/api/navigation` | 可保留常量 |
| `PLAYBACK_RATES` | 常量 | GET `/api/playback/rates` | 可保留常量 |
| `TIMELINE_TICKS` / `PALETTE` | 常量 | 无 | 保留前端 |
| `getLayerGroups` | 工厂 | GET `/api/scene/layers` | 改异步 |
| `VIEW_PRESETS` / `TOOLS` | 常量 | GET `/api/scene/*` | 可保留常量 |
| `TIMELINE_EVENTS` | 常量 | GET `/api/scene/timeline/events` | 改异步 |
| `getFlying` / `getStandby` | 工厂 | GET `/api/fleet?status=` | 改异步 |
| `FLEET_FILTERS` | 常量 | GET `/api/fleet/filters` | 改异步 |
| `TELEMETRY` / `TRACK_SEGMENTS` | 常量 | GET `/api/drone/{id}/*` | 改异步（随选中机切换） |
| `ALERTS` | 常量 | GET `/api/alerts` | 改异步 |
| `getTypes` | 工厂 | GET `/api/infrastructure/types` | 改异步 |
| `INFRA_ITEMS` | 常量 | GET `/api/infrastructure/items` | 改异步 |
| `SLOTS` / `BASE_INFO` / `COVERAGE` | 常量 | GET `/api/infrastructure/{id}/*` | 改异步（随选中设施切换） |
| `TABLE_DATA` | 常量 | GET `/api/infrastructure` | 改异步（含分页/筛选） |
| `TABLE_COLUMNS` | 常量 | 无 | 保留前端 |

---

## 6. 迁移步骤

1. **新建 API 层**：`src/api/` 下按模块建 `scene.js` / `trajectory.js` / `infrastructure.js` / `common.js`，用 `fetch` 封装第 4 节接口，统一解包 `code/data`。
2. **保持导出名不变**：让 `src/mock/index.js` 的各导出改为调用 API 层（或新建一个 `src/data/index.js` 切换导入源），视图的 import 路径不用动。
3. **视图改为异步装载**：将 `const xxx = ref(getXxx())` 改为 `const xxx = ref([])` + `onMounted(async () => { xxx.value = await fetchXxx() })`，模板无需改动。
4. **处理空态**：详情面板当前用 `selectedInfra = ref(infraItems[0])`，异步后初始为空，需加 `v-if="selectedInfra"` 或骨架屏。
5. **保留 mock 降级**：建议通过环境变量 `VITE_USE_MOCK` 在 mock 与 API 间切换，联调期两边都能跑。

示例：

```js
// src/api/scene.js
export async function fetchLayerGroups() {
  const res = await fetch('/api/scene/layers')
  const json = await res.json()
  if (json.code !== 0) throw new Error(json.message || '请求失败')
  return json.data
}
```

```vue
<script setup>
import { ref, onMounted } from 'vue'
import { fetchLayerGroups } from '../api/scene'

const layerGroups = ref([])
onMounted(async () => {
  layerGroups.value = await fetchLayerGroups()
})
</script>
```

---

## 7. 尚未纳入 mock 层的模板硬编码数据

以下数据目前直接写在模板里，抽取 mock 时未覆盖。接真实 API 时需一并处理，否则页面会出现「部分实时、部分静态」的不一致。

| 位置 | 硬编码内容 | 建议接口 |
|---|---|---|
| SceneView 坐标面板 | 经度 113.9408 / 纬度 22.5266 / 高程 86.4m / 比例尺 500m | GET `/api/scene/coordinate` |
| SceneView 视角面板 | 航向 0° / 俯仰 -45° / 视图高度 2.4km | GET `/api/scene/camera` |
| SceneView 图层面板 | badge「12 / 18」 | 由 layers 派生计算 |
| SceneView 时间轴 | 时间区间、进度 55%、帧率 58fps | GET `/api/scene/playback/status` |
| TrajectoryView 告警浮条 | PHANTOM-7 偏航 48m、距边界 320m | GET `/api/alerts/latest` |
| TrajectoryView 机队概览 | 47 / 2 / 3，分组「飞行中 · 12」「待飞 · 35」 | 由 `FLEET_FILTERS` 派生 |
| TrajectoryView 详情 | SN、电池 78%、GNSS 14 颗、4G 良好 | GET `/api/drone/{id}` |
| InfrastructureView 概览 | 186 / 14 / 4 / 204 | GET `/api/infrastructure/stats` |
| InfrastructureView 详情 | 容量 67%、8/12、占用 8/空闲 3/维护 1、今日 142 次 | GET `/api/infrastructure/{id}` |

---

## 8. 待后端确认事项

- 认证方式（Token / Cookie）与跨域配置。
- 响应结构是否采用 `{ code, data, message }`；若不同，API 层的解包逻辑需调整。
- 分页参数与排序参数的命名规范（当前表格仅前端排序，未接后端）。
- 遥测刷新机制：1Hz 轮询还是 WebSocket 推送。
- 图层开关/透明度、设施编辑等写操作的权限与审计要求。
