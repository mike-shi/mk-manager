/**
 * 模块3 · 起降场与基础设施管理 的静态示例数据。
 * 设施类型(active)会被点击切换，用工厂函数返回独立副本。
 */

export function getTypes() {
  return [
    { name: '起降场', cnt: '28', icon: 'building', active: true },
    { name: '充电桩', cnt: '96', icon: 'bolt', active: false },
    { name: '机巢', cnt: '42', icon: 'nest', active: false },
    { name: '维护站', cnt: '14', icon: 'maint', active: false },
    { name: '气象站', cnt: '24', icon: 'station', active: false },
    { name: '通信基站', cnt: '—', icon: 'comms', active: false },
  ]
}

export const INFRA_ITEMS = [
  { name: '南山中心起降场', badge: 'warning', badgeText: '繁忙', meta: 'VP-007 · 8/12 泊位 · 1.2km 覆盖', icon: 'building', color: '#FF8A1E', selected: true },
  { name: '前海枢纽起降场', badge: 'success', badgeText: '正常', meta: 'VP-003 · 3/8 泊位 · 1.0km 覆盖', icon: 'building', color: '#FF8A1E', selected: false },
  { name: '宝安西乡起降场', badge: 'danger', badgeText: '故障', meta: 'VP-012 · 通信中断 · 维修中', icon: 'building', color: '#EF4444', selected: false },
  { name: '福田 CBD 起降场', badge: 'success', badgeStatus: '正常', badgeText: '正常', meta: 'VP-005 · 2/10 泊位 · 1.5km 覆盖', icon: 'building', color: '#FF8A1E', selected: false },
  { name: '科技园充电桩群 A', status: '正常', badge: 'success', badgeText: '正常', meta: 'CS-21 · 12/16 可用 · 60kW', icon: 'bolt', color: '#22C55E', selected: false, group: '充电桩 · 96' },
  { name: '科技园充电桩群 B', status: '繁忙', badge: 'warning', badgeText: '繁忙', meta: 'CS-19 · 2/8 可用 · 排队 2', icon: 'bolt', color: '#F59E0B', selected: false },
]

// 泊位状态网格
export const SLOTS = [
  { n: '01', s: 'occupied' }, { n: '02', s: 'occupied' }, { n: '03', s: 'idle' },
  { n: '04', s: 'occupied' }, { n: '05', s: 'idle' }, { n: '06', s: 'occupied' },
  { n: '07', s: 'occupied' }, { n: '08', s: 'idle' }, { n: '09', s: 'occupied' },
  { n: '10', s: 'occupied' }, { n: '11', s: 'maint' }, { n: '12', s: 'occupied' },
]

// 24h 起降架次分布
export const COVERAGE = [20, 15, 30, 55, 75, 92, 88, 70, 62, 50, 45, 35]
export const COVERAGE_LABELS = ['00', '02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22']

export const BASE_INFO = [
  { k: '坐标', v: '113.9408, 22.5266', mono: true },
  { k: '高程', v: '86.4 m', mono: true },
  { k: '覆盖半径', v: '1.2 km', mono: true },
  { k: '最大起降', v: '12 架/小时', mono: true },
  { k: '运营时间', v: '06:00 - 23:00', mono: true },
  { k: '归属单位', v: '南山通航', mono: false },
]

export const TABLE_DATA = [
  { key: '1', id: 'VP-007', name: '南山中心起降场', type: 'A 级', status: '繁忙', statusColor: 'warning', slots: '8/12', rate: '67%', rateColor: 'warning', cover: '1.2 km', takeoff: '142', area: '南山', selected: true },
  { key: '2', id: 'VP-003', name: '前海枢纽起降场', type: 'A 级', status: '正常', statusColor: 'success', slots: '3/8', rate: '38%', rateColor: 'success', cover: '1.0 km', takeoff: '86', area: '前海', selected: false },
  { key: '3', id: 'VP-012', name: '宝安西乡起降场', type: 'B 级', status: '故障', statusColor: 'danger', slots: '0/6', rate: '—', rateColor: 'subtle', cover: '0.8 km', takeoff: '0', area: '宝安', selected: false },
  { key: '4', id: 'VP-005', name: '福田 CBD 起降场', type: 'A 级', status: '正常', statusColor: 'success', slots: '2/10', rate: '20%', rateColor: 'success', cover: '1.5 km', takeoff: '54', area: '福田', selected: false },
  { key: '5', id: 'VP-009', name: '龙华民治起降场', type: 'B 级', status: '正常', statusColor: 'success', slots: '4/6', rate: '67%', rateColor: 'warning', cover: '0.8 km', takeoff: '72', area: '龙华', selected: false },
  { key: '6', id: 'VP-011', name: '龙岗中心起降场', type: 'A 级', status: '正常', statusColor: 'success', slots: '1/8', rate: '13%', rateColor: 'success', cover: '1.0 km', takeoff: '38', area: '龙岗', selected: false },
]

export const TABLE_COLUMNS = [
  { title: '编号', dataIndex: 'id', width: 80 },
  { title: '名称', dataIndex: 'name', key: 'name' },
  { title: '类型', dataIndex: 'type', width: 70 },
  { title: '状态', dataIndex: 'status', key: 'status', width: 80 },
  { title: '泊位占用', dataIndex: 'slots', key: 'slots', width: 90, sorter: (a, b) => parseInt(a.slots) - parseInt(b.slots) },
  { title: '利用率', dataIndex: 'rate', key: 'rate', width: 80 },
  { title: '覆盖半径', dataIndex: 'cover', width: 90 },
  { title: '今日起降', dataIndex: 'takeoff', width: 90 },
  { title: '区域', dataIndex: 'area', width: 70 },
]
