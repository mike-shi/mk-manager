<script setup>
import {ref, computed, onMounted} from 'vue'
import {
  Button as AButton, Progress as AProgress,
} from 'ant-design-vue'
import AppTopBar from '../components/AppTopBar.vue'
import AppIcon from '../components/AppIcon.vue'
import {
  getFlying, getStandby,
  FLEET_FILTERS as fleetFilters,
  TELEMETRY as telemetry,
  TRACK_SEGMENTS as segments,
  ALERTS as alerts,
  PLAYBACK_RATES as rates,
  TIMELINE_TICKS as timelineTicks,
} from '../mock'

// 机队列表用工厂函数获取独立副本
const flying = ref(getFlying())
const standby = ref(getStandby())

// 组件本地交互状态
const fleetFilter = ref('全部')
const activeRate = ref('实时')
const selectedDrone = ref('DJI-M300')

onMounted(() => {
  console.log(1)
})

function pick(drone) { selectedDrone.value = drone.name }
</script>

<template>
  <div class="module-root">
    <div class="viewer-placeholder"><div class="viewer-tag">CESIUM 3D · 航迹实时追踪</div></div>

    <!-- 航迹 SVG 叠加 -->
    <div class="track-overlay">
      <svg class="track-svg" viewBox="0 0 1600 800" preserveAspectRatio="none">
        <defs>
          <linearGradient id="tg1" x1="0" x2="1"><stop offset="0" stop-color="#22D3EE" stop-opacity="0"/><stop offset="0.3" stop-color="#22D3EE" stop-opacity="0.4"/><stop offset="1" stop-color="#22D3EE"/></linearGradient>
          <linearGradient id="tg2" x1="0" x2="1"><stop offset="0" stop-color="#FF8A1E" stop-opacity="0"/><stop offset="1" stop-color="#FF8A1E" stop-opacity="0.9"/></linearGradient>
          <linearGradient id="tg3" x1="0" x2="1"><stop offset="0" stop-color="#22C55E" stop-opacity="0"/><stop offset="1" stop-color="#22C55E" stop-opacity="0.9"/></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <path d="M 200 600 Q 400 400 700 350 T 1200 200" stroke="rgba(138,149,168,0.4)" stroke-width="1.5" stroke-dasharray="6 5" fill="none"/>
        <path d="M 200 600 Q 400 420 680 360" stroke="url(#tg1)" stroke-width="2.5" fill="none" filter="url(#glow)"/>
        <path d="M 680 360 Q 720 350 760 345" stroke="#22D3EE" stroke-width="3" fill="none" filter="url(#glow)"/>
        <path d="M 1400 700 Q 1200 500 950 480 T 600 450" stroke="url(#tg2)" stroke-width="2" fill="none" filter="url(#glow)"/>
        <path d="M 100 250 Q 300 280 500 260 T 900 280" stroke="url(#tg3)" stroke-width="2" fill="none" filter="url(#glow)"/>
        <path d="M 1300 150 Q 1100 250 950 350" stroke="#EF4444" stroke-width="2" fill="none" filter="url(#glow)" opacity="0.9"/>
        <circle cx="200" cy="600" r="4" fill="#22D3EE" opacity="0.5"/>
        <circle cx="1400" cy="700" r="4" fill="#FF8A1E" opacity="0.5"/>
        <circle cx="100" cy="250" r="4" fill="#22C55E" opacity="0.5"/>
        <!-- 选中机 -->
        <circle cx="760" cy="345" r="14" fill="rgba(34,211,238,0.15)" filter="url(#glow)"/>
        <circle cx="760" cy="345" r="8" fill="rgba(34,211,238,0.3)"/>
        <g transform="translate(760 345)"><path d="M -7 -5 L 7 -5 L 5 5 L -5 5 Z" fill="#22D3EE" stroke="#0a0f1c" stroke-width="1"/></g>
        <g transform="translate(775 340)">
          <rect x="0" y="-10" width="92" height="20" rx="4" fill="rgba(17,24,39,0.9)" stroke="rgba(34,211,238,0.4)"/>
          <text x="6" y="3" fill="#22D3EE" font-family="Fira Code" font-size="10" font-weight="600">DJI-M300</text>
          <text x="58" y="3" fill="#8A95A8" font-family="Fira Code" font-size="9">182m</text>
        </g>
        <g transform="translate(600 450)"><circle r="10" fill="rgba(255,138,30,0.15)"/><circle r="6" fill="rgba(255,138,30,0.35)"/><path d="M -5 -3 L 5 -3 L 4 3 L -4 3 Z" fill="#FF8A1E" transform="rotate(35)"/></g>
        <g transform="translate(615 445)"><rect x="0" y="-10" width="80" height="18" rx="4" fill="rgba(17,24,39,0.9)" stroke="rgba(255,138,30,0.3)"/><text x="5" y="2" fill="#FF8A1E" font-family="Fira Code" font-size="9">eVTOL-X1</text></g>
        <g transform="translate(900 280)"><circle r="10" fill="rgba(34,197,94,0.15)"/><circle r="6" fill="rgba(34,197,94,0.35)"/><path d="M -5 -3 L 5 -3 L 4 3 L -4 3 Z" fill="#22C55E" transform="rotate(-20)"/></g>
        <g transform="translate(950 350)">
          <circle r="16" fill="rgba(239,68,68,0.15)" filter="url(#glow)"><animate attributeName="r" values="12;18;12" dur="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.4;0.1;0.4" dur="1.2s" repeatCount="indefinite"/></circle>
          <circle r="7" fill="rgba(239,68,68,0.4)"/><path d="M -5 -3 L 5 -3 L 4 3 L -4 3 Z" fill="#EF4444" transform="rotate(60)"/>
        </g>
        <g transform="translate(965 348)"><rect x="0" y="-10" width="96" height="20" rx="4" fill="rgba(239,68,68,0.15)" stroke="rgba(239,68,68,0.5)"/><text x="5" y="3" fill="#EF4444" font-family="Fira Code" font-size="10" font-weight="600">! PHANTOM-7</text></g>
        <path d="M 760 345 Q 820 330 900 310" stroke="#22D3EE" stroke-width="1.5" stroke-dasharray="3 4" fill="none" opacity="0.5"/>
        <ellipse cx="1100" cy="500" rx="120" ry="80" fill="rgba(239,68,68,0.05)" stroke="rgba(239,68,68,0.3)" stroke-width="1.5" stroke-dasharray="5 4"/>
        <text x="1040" y="505" fill="rgba(239,68,68,0.7)" font-family="Fira Code" font-size="10">RESTRICTED</text>
      </svg>
    </div>

    <AppTopBar :online="47" :alerts="2" search-placeholder="搜索无人机 / 设备ID / 航线" />

    <!-- 告警浮条 -->
    <div class="alert-bar">
      <div class="ab-icon"><AppIcon name="warning" :size="12" /></div>
      <div>
        <div class="ab-text"><b>PHANTOM-7</b> 偏离计划航线 48m · 接近禁飞区边界</div>
        <div class="ab-time mono">14:36:42 · 距边界 320m</div>
      </div>
      <div class="ab-action">处置 →</div>
    </div>

    <!-- 左侧：机队列表 -->
    <aside class="panel panel-fleet">
      <div class="panel-head">
        <AppIcon name="drone" class="icon" />
        <span class="title">机队列表</span><span class="badge">47/52</span>
        <AppIcon name="filter" class="head-close" :size="14" />
      </div>
      <div class="fleet-filter">
        <div
          v-for="f in fleetFilters" :key="f.label"
          class="chip" :class="{ active: fleetFilter === f.label }"
          @click="fleetFilter = f.label"
        >{{ f.label }}<span class="cnt">{{ f.count }}</span></div>
      </div>
      <div class="fleet-summary">
        <div class="fs-cell online"><div class="fs-val">47</div><div class="fs-lbl">在线</div></div>
        <div class="fs-cell warn"><div class="fs-val">2</div><div class="fs-lbl">告警</div></div>
        <div class="fs-cell off"><div class="fs-val">3</div><div class="fs-lbl">低电量</div></div>
      </div>
      <div class="panel-body" style="padding: 6px">
        <div class="section-label">飞行中 · 12</div>
        <div
          v-for="d in flying" :key="d.name" class="entity-item"
          :class="{ selected: selectedDrone === d.name }" @click="pick(d)"
        >
          <div class="ent-avatar" :style="{ background: d.color + '1f' }">
            <AppIcon name="hex" :size="16" :style="{ color: d.color }" />
            <span class="live-dot" :style="{ background: d.badge === 'danger' ? 'var(--danger)' : 'var(--success)' }"></span>
          </div>
          <div class="ent-info">
            <div class="ent-name">{{ d.name }}
              <span class="badge-status" :class="d.badge"><span class="dot"></span>{{ d.status }}</span>
            </div>
            <div class="ent-meta">{{ d.meta }}</div>
          </div>
        </div>
        <div class="section-label">待飞 · 35</div>
        <div v-for="d in standby" :key="d.name" class="entity-item" @click="pick(d)">
          <div class="ent-avatar" :style="{ background: d.color + '1f' }">
            <AppIcon name="hex" :size="16" :style="{ color: d.color }" />
          </div>
          <div class="ent-info">
            <div class="ent-name">{{ d.name }}
              <span class="badge-status" :class="d.badge === 'muted' ? '' : d.badge" :style="d.badge === 'muted' ? 'background:rgba(90,100,120,0.2);color:var(--fg-subtle)' : ''"><span class="dot" :style="d.badge === 'muted' ? 'background:var(--fg-subtle)' : ''"></span>{{ d.status }}</span>
            </div>
            <div class="ent-meta">{{ d.meta }}</div>
          </div>
        </div>
      </div>
    </aside>

    <!-- 右侧：详情 -->
    <aside class="panel panel-detail">
      <div class="panel-head">
        <AppIcon name="drone" class="icon" />
        <span class="title">实时详情</span><span class="badge">1Hz</span>
        <AppIcon name="close" class="head-close" :size="14" />
      </div>
      <div class="detail-hero">
        <div class="dh-top">
          <div class="drone-icon"><AppIcon name="drone" :size="24" /></div>
          <div style="flex: 1">
            <div class="dh-name">{{ selectedDrone }} <span class="badge-status success"><span class="dot"></span>飞行中</span></div>
            <div class="dh-id mono">SN: 4F8A2C · 多旋翼 · 巡检任务</div>
          </div>
        </div>
      </div>
      <div class="telemetry-grid">
        <div v-for="t in telemetry" :key="t.label" class="tele-cell" :class="{ warn: t.warn }">
          <div class="tc-lbl">{{ t.label }}</div>
          <div class="tc-val">{{ t.val }}</div>
          <div class="tc-unit">{{ t.unit }}</div>
        </div>
      </div>
      <div class="battery-row">
        <div class="br-top"><span class="br-lbl">电池 · 4S 锂电</span><span class="br-val mono">78% · 18:42 剩余</span></div>
        <AProgress :percent="78" :show-info="false" stroke-color="#22C55E" :stroke-width="6" />
        <div class="battery-segments"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>
      </div>
      <div class="signal-row">
        <div class="signal-bars"><i v-for="n in 5" :key="n" :class="{ off: n === 5 }"></i></div>
        <span class="sr-lbl">GNSS · 14 颗</span><span class="sr-val mono">-72 dBm</span>
      </div>
      <div class="signal-row">
        <div class="signal-bars"><i v-for="n in 5" :key="n" :class="{ off: n === 5 }"></i></div>
        <span class="sr-lbl">4G 链路</span><span class="sr-val mono">良好</span>
      </div>
      <div class="section-label" style="padding-top: 10px">航迹段</div>
      <div class="track-segments">
        <div v-for="s in segments" :key="s.name" class="track-seg" :class="{ selected: s.selected }">
          <span class="ts-dot" :style="{ background: s.color, boxShadow: s.selected ? '0 0 6px ' + s.color : 'none' }"></span>
          <div class="ts-info"><div class="ts-name">{{ s.name }}</div><div class="ts-meta">{{ s.meta }}</div></div>
          <span class="ts-time">{{ s.time }}</span>
        </div>
      </div>
      <div class="action-row">
        <AButton><AppIcon name="trajectory" :size="13" />回放</AButton>
        <AButton type="primary"><AppIcon name="compass" :size="13" />跟随</AButton>
        <AButton danger><AppIcon name="rotate" :size="13" />返航</AButton>
      </div>
    </aside>

    <!-- 底部：告警 + 时间轴 -->
    <footer class="bottombar" style="height: 140px">
      <div class="bottom-split">
        <div class="bottom-alerts">
          <div class="ba-title">实时告警 <span class="cnt">2</span></div>
          <div v-for="a in alerts" :key="a.name" class="alert-item">
            <span class="ai-dot" :style="{ background: a.dot, boxShadow: '0 0 6px ' + a.dot }"></span>
            <span class="ai-text"><b>{{ a.name }}</b> {{ a.text }}</span>
            <span class="ai-time">{{ a.time }}</span>
          </div>
        </div>
        <div class="timeline-wrap">
          <div class="timeline-head">
            <div class="tl-left">
              <button class="play-btn"><AppIcon name="play" :size="13" /></button>
              <div>
                <div class="tl-title">航迹时间轴 · 实时追踪</div>
                <div class="tl-time mono">2026-09-16 14:36:42 · 实时</div>
              </div>
            </div>
            <div class="tl-right">
              <AButton size="small">显示全部航迹</AButton>
              <AButton size="small" type="primary">仅选中</AButton>
              <AButton size="small"><AppIcon name="download" :size="13" />导出</AButton>
            </div>
          </div>
          <div class="timeline-track">
            <div class="timeline-ruler">
              <div v-for="t in timelineTicks" :key="t" class="tick">{{ t }}</div>
            </div>
            <div class="timeline-progress" style="width: 68%"></div>
            <div class="timeline-event" style="left: 24%"></div>
            <div class="timeline-event warn" style="left: 55%"></div>
            <div class="timeline-event" style="left: 67%"></div>
          </div>
          <div class="timeline-legend">
            <span><i style="background:var(--accent)"></i>DJI-M300</span>
            <span><i style="background:var(--primary)"></i>eVTOL-X1</span>
            <span><i style="background:var(--success)"></i>MAVIC-3E</span>
            <span><i style="background:var(--danger)"></i>PHANTOM-7</span>
            <span style="margin-left:auto" class="mono">12 条航迹 · 更新 1Hz</span>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.track-overlay { position: absolute; inset: 56px 0 96px 0; pointer-events: none; z-index: 10; }
.track-svg { width: 100%; height: 100%; }
.head-close { color: var(--fg-muted); cursor: pointer; }
.alert-bar {
  position: absolute; top: 72px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 10px; padding: 8px 16px;
  background: linear-gradient(135deg, rgba(239,68,68,0.18), rgba(239,68,68,0.08));
  border: 1px solid rgba(239,68,68,0.4); border-radius: 20px;
  box-shadow: 0 0 24px rgba(239,68,68,0.2); z-index: 30;
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
}
.ab-icon { width: 20px; height: 20px; border-radius: 50%; background: var(--danger); color: #fff; display: flex; align-items: center; justify-content: center; animation: pulse 1.2s ease-in-out infinite; }
.ab-text { font-size: 13px; } .ab-text b { color: var(--danger); }
.ab-time { font-size: 11px; color: var(--fg-muted); }
.ab-action { font-size: 11px; color: var(--accent); cursor: pointer; padding: 3px 10px; border-radius: 12px; background: rgba(34,211,238,0.1); border: 1px solid rgba(34,211,238,0.25); }

.panel-fleet { left: 16px; top: 72px; width: 320px; max-height: calc(100vh - 220px); }
.fleet-filter { display: flex; gap: 4px; padding: 8px; border-bottom: 1px solid var(--border); }
.chip { flex: 1; text-align: center; padding: 5px 0; font-size: 11px; border-radius: var(--radius-sm); cursor: pointer; color: var(--fg-muted); border: 1px solid transparent; transition: all 150ms ease-out; }
.chip:hover { background: var(--bg-hover); color: var(--fg); }
.chip.active { background: rgba(34,211,238,0.1); color: var(--accent); border-color: rgba(34,211,238,0.25); }
.chip .cnt { font-family: var(--font-mono); margin-left: 3px; font-size: 10px; }
.fleet-summary { display: flex; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--border); }
.fs-cell { flex: 1; text-align: center; }
.fs-val { font-family: var(--font-mono); font-size: 18px; font-weight: 600; }
.fs-lbl { font-size: 10px; color: var(--fg-muted); margin-top: 2px; }
.fs-cell.online .fs-val { color: var(--success); }
.fs-cell.warn .fs-val { color: var(--warning); }
.fs-cell.off .fs-val { color: var(--fg-subtle); }

.panel-detail { right: 16px; top: 72px; width: 360px; max-height: calc(100vh - 220px); }
.detail-hero { padding: 12px; border-bottom: 1px solid var(--border); background: linear-gradient(135deg, rgba(34,211,238,0.06), transparent); }
.dh-top { display: flex; align-items: center; gap: 12px; }
.drone-icon { width: 44px; height: 44px; border-radius: var(--radius-md); background: rgba(34,211,238,0.1); border: 1px solid rgba(34,211,238,0.3); display: flex; align-items: center; justify-content: center; color: var(--accent); }
.dh-name { font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
.dh-id { font-size: 11px; color: var(--fg-muted); margin-top: 2px; }
.telemetry-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 10px 12px; border-bottom: 1px solid var(--border); }
.tele-cell { background: var(--bg-hover); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 8px; text-align: center; }
.tc-lbl { font-size: 10px; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 0.5px; }
.tc-val { font-family: var(--font-mono); font-size: 17px; font-weight: 600; margin-top: 2px; line-height: 1.1; }
.tc-unit { font-size: 10px; color: var(--fg-muted); }
.tele-cell.warn .tc-val { color: var(--warning); }
.battery-row { padding: 10px 12px; border-bottom: 1px solid var(--border); }
.br-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }
.br-lbl { font-size: 11px; color: var(--fg-muted); }
.br-val { font-size: 13px; }
.battery-segments { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle); margin-top: 4px; }
.signal-row { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid var(--border); }
.signal-bars { display: flex; gap: 2px; align-items: flex-end; }
.signal-bars i { width: 4px; background: var(--success); border-radius: 1px; box-shadow: 0 0 4px rgba(34,197,94,0.4); }
.signal-bars i:nth-child(1) { height: 5px; } .signal-bars i:nth-child(2) { height: 8px; }
.signal-bars i:nth-child(3) { height: 11px; } .signal-bars i:nth-child(4) { height: 14px; }
.signal-bars i:nth-child(5) { height: 17px; }
.signal-bars i.off { background: var(--bg-hover); box-shadow: none; }
.sr-lbl { font-size: 11px; color: var(--fg-muted); flex: 1; }
.sr-val { font-size: 12px; }
.track-segments { padding: 0 12px 8px; }
.track-seg { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: var(--radius-md); cursor: pointer; transition: background 150ms ease-out; margin-bottom: 2px; }
.track-seg:hover { background: var(--bg-hover); }
.track-seg.selected { background: rgba(34,211,238,0.08); box-shadow: inset 0 0 0 1px rgba(34,211,238,0.2); }
.ts-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.ts-info { flex: 1; min-width: 0; }
.ts-name { font-size: 12px; }
.ts-meta { font-family: var(--font-mono); font-size: 10px; color: var(--fg-muted); margin-top: 2px; }
.ts-time { font-family: var(--font-mono); font-size: 10px; color: var(--fg-subtle); }
.action-row { display: flex; gap: 6px; padding: 10px 12px; border-top: 1px solid var(--border); }
.action-row .ant-btn { flex: 1; justify-content: center; }

.bottom-split { display: flex; height: 100%; }
.bottom-alerts { width: 360px; border-right: 1px solid var(--border); padding: 8px 12px; overflow-y: auto; }
.ba-title { font-size: 11px; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px; display: flex; align-items: center; gap: 6px; }
.ba-title .cnt { background: var(--danger); color: #fff; padding: 1px 6px; border-radius: 8px; font-size: 10px; font-family: var(--font-mono); }
.alert-item { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: var(--radius-md); margin-bottom: 2px; cursor: pointer; transition: background 150ms ease-out; }
.alert-item:hover { background: var(--bg-hover); }
.ai-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.ai-text { flex: 1; font-size: 12px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ai-time { font-family: var(--font-mono); font-size: 10px; color: var(--fg-subtle); }
.timeline-wrap { flex: 1; padding: 8px 20px; }
.timeline-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.tl-left { display: flex; align-items: center; gap: 12px; }
.tl-title { font-size: 12px; color: var(--fg-muted); }
.tl-time { font-size: 13px; color: var(--accent); }
.tl-right { display: flex; gap: 6px; }
.play-btn { width: 28px; height: 28px; border-radius: 50%; background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 0 12px var(--primary-glow); border: none; }
.timeline-track { position: relative; height: 36px; background: var(--bg-elevated); border-radius: var(--radius-md); border: 1px solid var(--border); overflow: hidden; }
.timeline-ruler { position: absolute; inset: 0; display: flex; }
.timeline-ruler .tick { flex: 1; border-right: 1px solid var(--border); font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle); padding: 3px 0 0 4px; }
.timeline-ruler .tick:last-child { border-right: none; }
.timeline-progress { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, rgba(34,211,238,0.05), rgba(34,211,238,0.15)); border-right: 2px solid var(--accent); box-shadow: 2px 0 8px var(--accent-glow); pointer-events: none; }
.timeline-event { position: absolute; top: 18px; width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 8px solid var(--danger); transform: translateX(-50%); filter: drop-shadow(0 0 3px var(--danger)); }
.timeline-event.warn { border-top-color: var(--warning); filter: drop-shadow(0 0 3px var(--warning)); }
.timeline-legend { display: flex; gap: 14px; font-size: 10px; color: var(--fg-muted); margin-top: 4px; }
.timeline-legend span { display: flex; align-items: center; gap: 4px; }
.timeline-legend i { width: 8px; height: 8px; border-radius: 2px; }
</style>
