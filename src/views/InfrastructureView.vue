<script setup>
import { ref } from 'vue'
import {
  Table as ATable, Button as AButton, Progress as AProgress,
} from 'ant-design-vue'
import AppTopBar from '../components/AppTopBar.vue'
import AppIcon from '../components/AppIcon.vue'
import {
  getTypes,
  INFRA_ITEMS as infraItems,
  SLOTS as slots,
  COVERAGE as coverage,
  COVERAGE_LABELS as coverageLabels,
  BASE_INFO as baseInfo,
  TABLE_DATA as tableData,
  TABLE_COLUMNS as columns,
} from '../mock'

// 设施类型开关可被交互修改，用工厂函数获取独立副本
const types = ref(getTypes())

const selectedInfra = ref(infraItems[0])
function pick(item) { selectedInfra.value = item }
</script>

<template>
  <div class="module-root">
    <div class="viewer-placeholder"><div class="viewer-tag">CESIUM 3D · 基础设施空间分布</div></div>

    <!-- 设施分布 SVG -->
    <div class="infra-overlay">
      <svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="glow3"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <radialGradient id="padGrad"><stop offset="0" stop-color="#FF8A1E" stop-opacity="0.4"/><stop offset="1" stop-color="#FF8A1E" stop-opacity="0"/></radialGradient>
          <radialGradient id="chargeGrad"><stop offset="0" stop-color="#22C55E" stop-opacity="0.4"/><stop offset="1" stop-color="#22C55E" stop-opacity="0"/></radialGradient>
          <radialGradient id="faultGrad"><stop offset="0" stop-color="#EF4444" stop-opacity="0.4"/><stop offset="1" stop-color="#EF4444" stop-opacity="0"/></radialGradient>
        </defs>
        <circle cx="540" cy="380" r="180" fill="rgba(255,138,30,0.04)" stroke="rgba(255,138,30,0.2)" stroke-width="1" stroke-dasharray="5 4"/>
        <text x="700" y="370" fill="rgba(255,138,30,0.5)" font-family="Fira Code" font-size="9">覆盖半径 1.2km</text>
        <circle cx="540" cy="380" r="48" fill="url(#padGrad)"/>
        <circle cx="540" cy="380" r="32" fill="none" stroke="#FF8A1E" stroke-width="1.5" opacity="0.6"><animate attributeName="r" values="28;40;28" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.6;0.1;0.6" dur="2s" repeatCount="indefinite"/></circle>
        <line x1="540" y1="380" x2="320" y2="500" stroke="rgba(34,211,238,0.3)" stroke-width="1" stroke-dasharray="4 4"/>
        <line x1="540" y1="380" x2="780" y2="480" stroke="rgba(34,211,238,0.3)" stroke-width="1" stroke-dasharray="4 4"/>
        <line x1="540" y1="380" x2="900" y2="220" stroke="rgba(34,211,238,0.2)" stroke-width="1" stroke-dasharray="4 4"/>
        <g transform="translate(540 380)" filter="url(#glow3)">
          <rect x="-14" y="-14" width="28" height="28" rx="4" fill="rgba(255,138,30,0.2)" stroke="#FF8A1E" stroke-width="2"/>
          <path d="M -7 0 L 7 0 M 0 -7 L 0 7" stroke="#FF8A1E" stroke-width="2"/>
          <text x="22" y="4" fill="#FF8A1E" font-family="Fira Code" font-size="11" font-weight="600">VP-007</text>
          <text x="22" y="18" fill="#8A95A8" font-family="Fira Code" font-size="9">8/12 泊位</text>
        </g>
        <g transform="translate(900 220)" filter="url(#glow3)"><rect x="-11" y="-11" width="22" height="22" rx="3" fill="rgba(255,138,30,0.15)" stroke="#FF8A1E" stroke-width="1.5"/><path d="M -5 0 L 5 0 M 0 -5 L 0 5" stroke="#FF8A1E" stroke-width="1.5"/><text x="18" y="3" fill="#FF8A1E" font-family="Fira Code" font-size="10">VP-003</text></g>
        <circle cx="1200" cy="450" r="40" fill="url(#faultGrad)"/>
        <g transform="translate(1200 450)" filter="url(#glow3)"><rect x="-11" y="-11" width="22" height="22" rx="3" fill="rgba(239,68,68,0.15)" stroke="#EF4444" stroke-width="1.5"/><path d="M -5 -5 L 5 5 M 5 -5 L -5 5" stroke="#EF4444" stroke-width="1.5"/><text x="18" y="3" fill="#EF4444" font-family="Fira Code" font-size="10">VP-012</text><circle r="18" fill="none" stroke="#EF4444" stroke-width="1" opacity="0.5"><animate attributeName="r" values="14;22;14" dur="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.5;0;0.5" dur="1.2s" repeatCount="indefinite"/></circle></g>
        <circle cx="320" cy="500" r="30" fill="url(#chargeGrad)"/>
        <g transform="translate(320 500)"><circle r="8" fill="rgba(34,197,94,0.2)" stroke="#22C55E" stroke-width="1.5"/><path d="M -3 -2 L -3 2 M -1 0 L -1 4 M 1 -3 L 1 3 M 3 -1 L 3 3" stroke="#22C55E" stroke-width="1.2"/><text x="14" y="3" fill="#22C55E" font-family="Fira Code" font-size="9">CS-21</text></g>
        <g transform="translate(380 530)"><circle r="8" fill="rgba(34,197,94,0.2)" stroke="#22C55E" stroke-width="1.5"/><text x="14" y="3" fill="#22C55E" font-family="Fira Code" font-size="9">CS-22</text></g>
        <g transform="translate(780 480)"><polygon points="-10,-8 10,-8 12,8 -12,8" fill="rgba(59,130,246,0.15)" stroke="#3B82F6" stroke-width="1.5"/><path d="M 0 -8 L 0 8" stroke="#3B82F6" stroke-width="1"/><text x="16" y="3" fill="#3B82F6" font-family="Fira Code" font-size="9">NEST-05</text></g>
        <g transform="translate(1100 300)"><polygon points="-10,-8 10,-8 12,8 -12,8" fill="rgba(59,130,246,0.15)" stroke="#3B82F6" stroke-width="1.5"/><text x="16" y="3" fill="#3B82F6" font-family="Fira Code" font-size="9">NEST-08</text></g>
        <g transform="translate(680 180)"><circle r="6" fill="rgba(138,149,168,0.2)" stroke="#8A95A8" stroke-width="1.2"/><path d="M 0 -6 L 0 -10 M -4 -10 L 4 -10" stroke="#8A95A8" stroke-width="1"/><text x="11" y="3" fill="#8A95A8" font-family="Fira Code" font-size="9">WS-03</text></g>
      </svg>
    </div>

    <AppTopBar :online="186" :alerts="4" online-label="正常" alert-label="故障" search-placeholder="搜索设施 / 编号 / 区域" />

    <!-- 左侧：设施类型与列表 -->
    <aside class="panel panel-infra">
      <div class="panel-head">
        <AppIcon name="building" class="icon" />
        <span class="title">基础设施</span><span class="badge">204</span>
        <AppIcon name="plus" class="head-close" :size="14" />
      </div>
      <div class="type-filter">
        <div v-for="t in types" :key="t.name" class="type-chip" :class="{ active: t.active }" @click="t.active = !t.active">
          <div class="tc-icon"><AppIcon :name="t.icon" :size="14" /></div>
          <div class="tc-text"><div class="tc-name">{{ t.name }}</div><div class="tc-cnt">{{ t.cnt }}</div></div>
        </div>
      </div>
      <div class="infra-overview">
        <div class="ov-cell ok"><div class="ov-val">186</div><div class="ov-lbl">正常</div></div>
        <div class="ov-cell busy"><div class="ov-val">14</div><div class="ov-lbl">繁忙</div></div>
        <div class="ov-cell fault"><div class="ov-val">4</div><div class="ov-lbl">故障</div></div>
        <div class="ov-cell"><div class="ov-val">204</div><div class="ov-lbl">总计</div></div>
      </div>
      <div class="panel-body" style="padding: 6px">
        <template v-for="item in infraItems" :key="item.name">
          <div v-if="item.group" class="section-label">{{ item.group }}</div>
          <div class="infra-item" :class="{ selected: selectedInfra.name === item.name }" @click="pick(item)">
            <div class="ii-icon" :style="{ background: item.color + '1f' }"><AppIcon :name="item.icon" :size="16" :style="{ color: item.color }" /></div>
            <div class="ii-info">
              <div class="ii-name">{{ item.name }} <span class="badge-status" :class="item.badge"><span class="dot"></span>{{ item.badgeText }}</span></div>
              <div class="ii-meta">{{ item.meta }}</div>
            </div>
          </div>
        </template>
      </div>
    </aside>

    <!-- 右侧：设施详情 -->
    <aside class="panel panel-infra-detail">
      <div class="panel-head">
        <AppIcon name="building" class="icon" />
        <span class="title">设施详情</span><span class="badge">实时</span>
        <AppIcon name="close" class="head-close" :size="14" />
      </div>
      <div class="infra-hero">
        <div class="dh-top">
          <div class="ih-icon"><AppIcon name="building" :size="26" /></div>
          <div style="flex: 1">
            <div class="ih-name">南山中心起降场 <span class="badge-status warning"><span class="dot"></span>繁忙</span></div>
            <div class="ih-id mono">VP-007 · 深圳南山区科技园 · 类型 A 级</div>
          </div>
        </div>
      </div>
      <div class="capacity-ring">
        <div class="ring-wrap">
          <AProgress type="circle" :percent="67" :size="80" :stroke-width="6" stroke-color="#FF8A1E" :show-info="false" />
          <div class="ring-center"><b>8/12</b><small>泊位</small></div>
        </div>
        <div class="cap-info">
          <div class="ci-row busy"><span>占用中</span><span class="ci-val">8</span></div>
          <div class="ci-row idle"><span>空闲</span><span class="ci-val">3</span></div>
          <div class="ci-row maint"><span>维护</span><span class="ci-val">1</span></div>
          <div class="ci-row" style="margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--border)">
            <span class="muted">利用率</span><span class="ci-val" style="color: var(--warning)">67%</span>
          </div>
        </div>
      </div>
      <div class="slots-title">泊位状态 <span class="mono" style="color: var(--fg-muted)">12 位</span></div>
      <div class="slots-grid">
        <div v-for="s in slots" :key="s.n" class="slot" :class="s.s">
          {{ s.n }}<span v-if="s.s === 'occupied'" class="slot-pulse"></span>
        </div>
      </div>
      <div class="coverage-section">
        <div class="cs-title"><span>24h 起降架次</span><span class="mono" style="color: var(--fg)">今日 142 次</span></div>
        <div class="coverage-bars">
          <div v-for="(h, i) in coverage" :key="i" class="cov-bar" :class="{ warn: h >= 88 }" :style="{ height: h + '%' }"></div>
        </div>
        <div class="cov-labels"><span v-for="l in coverageLabels" :key="l">{{ l }}</span></div>
      </div>
      <div class="base-info">
        <div class="cs-title" style="margin-bottom: 6px">基础信息</div>
        <div v-for="b in baseInfo" :key="b.k" class="bi-row">
          <span class="muted">{{ b.k }}</span><span :class="{ mono: b.mono }">{{ b.v }}</span>
        </div>
      </div>
      <div class="action-row">
        <AButton><AppIcon name="eye" :size="13" />定位</AButton>
        <AButton type="primary"><AppIcon name="chart" :size="13" />分析</AButton>
        <AButton><AppIcon name="edit" :size="13" />编辑</AButton>
      </div>
    </aside>

    <!-- 底部：设施清单表格 -->
    <footer class="bottombar" style="height: 200px">
      <div class="table-head">
        <div class="th-title">设施清单 · <b>起降场 28</b> 项</div>
        <div class="th-actions">
          <AButton size="small"><AppIcon name="download" :size="13" />导出</AButton>
          <AButton size="small" type="primary"><AppIcon name="plus" :size="13" />新增设施</AButton>
        </div>
      </div>
      <ATable
        class="infra-table" size="small" :columns="columns" :data-source="tableData"
        :pagination="false" :scroll="{ y: 120 }" :row-class-name="r => r.selected ? 'row-selected' : ''"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'name'"><span class="name-cell">{{ record.name }}</span></template>
          <template v-if="column.key === 'status'">
            <span class="mini-status" :style="{ color: 'var(--' + record.statusColor + ')' }">
              <span class="dot" :style="{ background: 'var(--' + record.statusColor + ')' }"></span>{{ record.status }}
            </span>
          </template>
          <template v-if="column.key === 'rate'"><span :style="{ color: record.rateColor === 'subtle' ? 'var(--fg-subtle)' : 'var(--' + record.rateColor + ')' }">{{ record.rate }}</span></template>
          <template v-if="column.key === 'slots'"><span class="mono">{{ record.slots }}</span></template>
        </template>
      </ATable>
    </footer>
  </div>
</template>

<style scoped>
.infra-overlay { position: absolute; inset: 56px 0 200px 0; pointer-events: none; z-index: 10; }
.infra-overlay svg { width: 100%; height: 100%; }
.head-close { color: var(--fg-muted); cursor: pointer; }
.panel-infra { left: 16px; top: 72px; width: 320px; max-height: calc(100vh - 280px); }
.type-filter { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px; border-bottom: 1px solid var(--border); }
.type-chip { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: var(--radius-md); border: 1px solid var(--border); background: var(--bg-hover); cursor: pointer; transition: all 150ms ease-out; }
.type-chip:hover { border-color: var(--border-strong); }
.type-chip.active { border-color: rgba(34,211,238,0.4); background: rgba(34,211,238,0.08); box-shadow: 0 0 0 1px rgba(34,211,238,0.2) inset; }
.tc-icon { width: 24px; height: 24px; border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center; background: var(--bg-elevated); color: var(--fg-muted); }
.type-chip.active .tc-icon { background: rgba(34,211,238,0.15); color: var(--accent); }
.tc-text { flex: 1; min-width: 0; }
.tc-name { font-size: 12px; }
.tc-cnt { font-family: var(--font-mono); font-size: 10px; color: var(--fg-muted); }
.infra-overview { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 10px 8px; border-bottom: 1px solid var(--border); }
.ov-cell { text-align: center; }
.ov-val { font-family: var(--font-mono); font-size: 18px; font-weight: 600; }
.ov-lbl { font-size: 10px; color: var(--fg-muted); margin-top: 2px; }
.ov-cell.ok .ov-val { color: var(--success); }
.ov-cell.busy .ov-val { color: var(--warning); }
.ov-cell.fault .ov-val { color: var(--danger); }
.infra-item { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: var(--radius-md); cursor: pointer; transition: all 150ms ease-out; border-left: 2px solid transparent; margin-bottom: 2px; }
.infra-item:hover { background: var(--bg-hover); }
.infra-item.selected { background: rgba(34,211,238,0.08); border-left-color: var(--accent); box-shadow: 0 0 12px rgba(34,211,238,0.1) inset; }
.ii-icon { width: 32px; height: 32px; border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.ii-info { flex: 1; min-width: 0; }
.ii-name { font-size: 13px; font-weight: 500; display: flex; align-items: center; gap: 6px; }
.ii-meta { font-family: var(--font-mono); font-size: 11px; color: var(--fg-muted); margin-top: 2px; }

.panel-infra-detail { right: 16px; top: 72px; width: 360px; max-height: calc(100vh - 280px); }
.infra-hero { padding: 12px; border-bottom: 1px solid var(--border); background: linear-gradient(135deg, rgba(255,138,30,0.06), transparent); }
.dh-top { display: flex; align-items: center; gap: 12px; }
.ih-icon { width: 48px; height: 48px; border-radius: var(--radius-md); background: rgba(255,138,30,0.12); border: 1px solid rgba(255,138,30,0.3); display: flex; align-items: center; justify-content: center; color: var(--primary); }
.ih-name { font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
.ih-id { font-size: 11px; color: var(--fg-muted); margin-top: 2px; }
.capacity-ring { display: flex; align-items: center; gap: 14px; padding: 14px 12px; border-bottom: 1px solid var(--border); }
.ring-wrap { position: relative; width: 80px; height: 80px; flex-shrink: 0; }
.ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ring-center b { font-family: var(--font-mono); font-size: 15px; }
.ring-center small { font-size: 9px; color: var(--fg-muted); }
.cap-info { flex: 1; }
.ci-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; }
.ci-val { font-family: var(--font-mono); }
.ci-row.busy .ci-val { color: var(--warning); }
.ci-row.idle .ci-val { color: var(--success); }
.ci-row.maint .ci-val { color: var(--fg-muted); }
.slots-title { padding: 10px 12px 4px; font-size: 11px; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 1px; display: flex; justify-content: space-between; }
.slots-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; padding: 0 12px 10px; border-bottom: 1px solid var(--border); }
.slot { aspect-ratio: 1; border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 10px; font-weight: 600; border: 1px solid var(--border); position: relative; }
.slot.occupied { background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.3); color: var(--warning); }
.slot.idle { background: rgba(34,197,94,0.1); border-color: rgba(34,197,94,0.25); color: var(--success); }
.slot.maint { background: rgba(90,100,120,0.15); color: var(--fg-subtle); }
.slot .slot-pulse { position: absolute; inset: -2px; border-radius: var(--radius-sm); border: 1px solid currentColor; opacity: 0; animation: pulse 1.2s ease-in-out infinite; }
.coverage-section { padding: 12px; border-bottom: 1px solid var(--border); }
.cs-title { font-size: 11px; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 1px; display: flex; justify-content: space-between; }
.coverage-bars { display: flex; align-items: flex-end; gap: 4px; height: 60px; margin-top: 8px; }
.cov-bar { flex: 1; background: linear-gradient(180deg, var(--accent), rgba(34,211,238,0.2)); border-radius: 2px 2px 0 0; min-height: 4px; }
.cov-bar.warn { background: linear-gradient(180deg, var(--warning), rgba(245,158,11,0.2)); }
.cov-labels { display: flex; gap: 4px; margin-top: 4px; }
.cov-labels span { flex: 1; text-align: center; font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle); }
.base-info { padding: 10px 12px; }
.bi-row { display: flex; justify-content: space-between; font-size: 12px; margin-top: 5px; }

.table-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 20px; border-bottom: 1px solid var(--border); height: 40px; }
.th-title { font-size: 12px; color: var(--fg-muted); }
.th-title b { color: var(--fg); font-weight: 600; }
.th-actions { display: flex; gap: 6px; }
.infra-table { flex: 1; overflow: auto; }
.infra-table :deep(.ant-table) { background: transparent; }
.infra-table :deep(.ant-table-thead > tr > th) { padding: 6px 12px !important; font-size: 10px !important; }
.infra-table :deep(.ant-table-tbody > tr > td) { padding: 6px 12px !important; font-family: var(--font-mono); font-size: 11px; }
.infra-table :deep(.ant-table-tbody > tr.row-selected > td) { background: rgba(34,211,238,0.06) !important; box-shadow: inset 2px 0 0 var(--accent); }
.name-cell { font-family: var(--font-ui); font-size: 12px; }
.mini-status { display: inline-flex; align-items: center; gap: 5px; }
.mini-status .dot { width: 6px; height: 6px; border-radius: 50%; }
.action-row { display: flex; gap: 6px; padding: 8px 12px; }
.action-row .ant-btn { flex: 1; justify-content: center; }
</style>
