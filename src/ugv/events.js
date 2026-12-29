/**
 * 回放事件模型（6 个节点，同时驱动右侧列表 / 时间轴 mark / 场景 pin）
 */
import {
  BACK_S0, ROUTE_LEN, S_CROSS1, S_STOP2, SHIFT_S0, timeAtS,
} from './route'

export const EVENTS = [
  { t: 0, kind: 'success', short: '发车', title: '任务开始 · 起点发车', desc: 'A 站点 · 车辆自检完成，L4 自动驾驶接管', s: 0, lat: 8.6 },
  { t: 27.5, kind: 'warning', short: '减速', title: '减速让行 · 通过斑马线', desc: '前方斑马线，车速 18 → 9 km/h', s: S_CROSS1, lat: 8.5 },
  { t: 62, kind: 'orange', short: '变道', title: '变道避让 · 借道内侧车道', desc: '右侧车道施工锥桶，向左变道绕行', s: SHIFT_S0 + 6, lat: 8.5 },
  // 恢复车道的时间由路线反算（依赖 s 表）
  { t: timeAtS(BACK_S0), kind: 'info', short: '回正', title: '恢复车道 · 返回右侧车道', desc: '避让结束，开启右转向灯驶回原车道', s: BACK_S0 + 6, lat: 8.5 },
  { t: 160, kind: 'warning', short: '让行', title: '礼让行人 · 斑马线前停车', desc: '检测到行人横穿，停车等待 8.5 秒', s: S_STOP2 + 1.2, lat: 8.5 },
  { t: 200, kind: 'success', short: '到站', title: '到站停靠 · 任务完成', desc: 'B 站点 · 全程 720 m，耗时 3 分 20 秒', s: ROUTE_LEN, lat: 8.6 },
]

export const KIND_COLOR = { success: '#22C55E', warning: '#F59E0B', orange: '#FF8A1E', info: '#22D3EE' }
export const KIND_GLOW = {
  success: 'rgba(34,197,94,0.45)',
  warning: 'rgba(245,158,11,0.45)',
  orange: 'rgba(255,138,30,0.5)',
  info: 'rgba(34,211,238,0.45)',
}
