/**
 * 模块2 · 无人机/eVTOL 航迹管理 的静态示例数据。
 * 机队列表为工厂函数，避免多实例共享同一份引用。
 */

export function getFlying() {
  return [
    { name: 'DJI-M300', status: '飞行', color: '#22D3EE', meta: '182m · 14.2m/s · 电量 78%', badge: 'success', selected: true },
    { name: 'eVTOL-X1', status: '巡航', color: '#FF8A1E', meta: '320m · 22.5m/s · 电量 65%', badge: 'success', selected: false },
    { name: 'MAVIC-3E', status: '巡检', color: '#22C55E', meta: '96m · 8.1m/s · 电量 91%', badge: 'success', selected: false },
    { name: 'PHANTOM-7', status: '偏航', color: '#EF4444', meta: '144m · 11.8m/s · 电量 42%', badge: 'danger', selected: false },
  ]
}

export function getStandby() {
  return [
    { name: 'DJI-M350', status: '待命', color: '#8A95A8', meta: '起降场 #07 · 电量 100%', badge: 'info', selected: false },
    { name: 'INSPIRE-3', status: '充电', color: '#F59E0B', meta: '起降场 #03 · 电量 34%', badge: 'warning', selected: false },
    { name: 'MAVIC-3T', status: '离线', color: '#5A6478', meta: '最后在线 13:24', badge: 'muted', selected: false },
  ]
}

export const FLEET_FILTERS = [
  { label: '全部', count: 52 }, { label: '在线', count: 47 },
  { label: '告警', count: 2 }, { label: '离线', count: 5 },
]

export const TELEMETRY = [
  { label: '高度', val: '182', unit: 'm AGL' },
  { label: '速度', val: '14.2', unit: 'm/s' },
  { label: '航向', val: '047°', unit: 'NE' },
  { label: '爬升率', val: '+0.8', unit: 'm/s' },
  { label: '温度', val: '24°', unit: '℃' },
  { label: '风速', val: '7.2', unit: 'm/s', warn: true },
]

export const TRACK_SEGMENTS = [
  { name: '实时航迹', meta: '已飞 2.4 km · 用时 06:24', time: '14:36', color: 'var(--accent)', selected: true },
  { name: '计划航线', meta: '总长 6.8 km · 预计 14:52', time: '—', color: 'var(--fg-muted)', selected: false },
  { name: '历史 09-15', meta: '5.1 km · 23 min', time: '昨日', color: 'var(--info)', selected: false },
]

export const ALERTS = [
  { name: 'PHANTOM-7', text: '偏航 48m · 接近禁飞区', time: '14:36', dot: 'var(--danger)' },
  { name: 'INSPIRE-3', text: '电量低 34% · 建议返航', time: '14:35', dot: 'var(--warning)' },
  { name: 'MAVIC-3E', text: '信号弱 -84 dBm', time: '14:32', dot: 'var(--info)' },
  { name: 'MAVIC-3T', text: '链路中断', time: '13:24', dot: 'var(--fg-subtle)' },
]
