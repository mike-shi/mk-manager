<script setup>
import { computed } from 'vue'
import AppIcon from '../AppIcon.vue'
import UgvSpeedChart from './UgvSpeedChart.vue'
import UgvEventList from './UgvEventList.vue'
import { EVENTS } from '../../ugv/events'

const props = defineProps({
  telemetry: { type: Object, required: true },
  t: { type: Number, default: 0 },
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['jump'])

const eventCount = computed(() => EVENTS.length)
</script>

<template>
  <aside class="panel panel-right" :class="{ open }" aria-label="遥测与事件">
    <div class="panel-head">
      <AppIcon name="trajectory" class="icon" :size="16" />
      <span class="title">实时遥测</span>
      <span class="badge live"><i></i>REPLAY</span>
    </div>
    <div class="panel-body rp-body">
      <div class="speed-row">
        <div class="speed-main">
          <span class="speed-val mono">{{ telemetry.speedText }}</span>
          <span class="speed-unit">km/h</span>
        </div>
        <div class="speed-side">
          <span class="drive-chip"><i></i>L4 自动驾驶 · 车道保持</span>
          <span class="speed-sub">限速 <b class="mono">30</b> km/h <span class="sep">|</span> 巡航 <b class="mono">20</b> km/h</span>
        </div>
      </div>

      <div class="tele-grid">
        <div class="tele-cell"><span class="tl">转向角</span><b class="mono">{{ telemetry.steerText }}</b></div>
        <div class="tele-cell"><span class="tl">航向角</span><b class="mono">{{ telemetry.headingText }}</b></div>
        <div class="tele-cell"><span class="tl">加速度</span><b class="mono">{{ telemetry.accText }}</b></div>
        <div class="tele-cell"><span class="tl">电池电量</span><b class="mono">{{ telemetry.batteryText }}</b></div>
        <div class="tele-cell"><span class="tl">累计里程</span><b class="mono">{{ telemetry.mileageText }}</b></div>
        <div class="tele-cell"><span class="tl">接管次数</span><b class="mono">0 次</b></div>
      </div>

      <UgvSpeedChart :t="t" />

      <div class="section-row">
        <span>事件时间线</span>
        <span class="sl-hint">EVENTS</span>
        <span class="ev-count">{{ eventCount }}</span>
      </div>
      <UgvEventList :t="t" @jump="emit('jump', $event)" />
    </div>
  </aside>
</template>

<style scoped>
.panel-right {
  right: var(--side-gap); top: var(--panel-top);
  width: var(--right-w); bottom: var(--bottom-space);
  z-index: 20;
}
.rp-body { padding: 12px; }
.badge.live {
  display: inline-flex; align-items: center; gap: 5px;
  background: rgba(255, 138, 30, 0.12); color: var(--primary);
}
.badge.live i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 6px currentColor; animation: blink 1.8s ease-in-out infinite; }

.speed-row {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}
.speed-main { display: flex; align-items: baseline; gap: 6px; }
.speed-val {
  font-size: 38px; font-weight: 600; line-height: 1;
  letter-spacing: -1px; color: var(--fg);
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 22px rgba(34, 211, 238, 0.25);
}
.speed-unit { font-size: 11px; color: var(--fg-muted); }
.speed-side { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; padding-bottom: 3px; }
.drive-chip {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 2px 6px; border-radius: 4px;
  font-size: 10px; white-space: nowrap;
  color: var(--accent);
  background: rgba(34, 211, 238, 0.09);
  border: 1px solid rgba(34, 211, 238, 0.2);
}
.drive-chip i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 5px currentColor; }
.speed-sub { font-size: 10px; color: var(--fg-subtle); white-space: nowrap; }
.speed-sub b { font-weight: 500; color: var(--fg-muted); }
.speed-sub .sep { opacity: 0.4; margin: 0 3px; }

.tele-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px; }
.tele-cell {
  display: flex; flex-direction: column; gap: 2px; min-width: 0;
  padding: 6px 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}
.tele-cell .tl { font-size: 10px; color: var(--fg-subtle); white-space: nowrap; }
.tele-cell b { font-size: 13px; font-weight: 600; color: var(--fg); font-variant-numeric: tabular-nums; white-space: nowrap; }

.section-row {
  display: flex; align-items: center; gap: 6px;
  padding: 12px 2px 6px;
  font-size: 10px; font-weight: 600; text-transform: uppercase;
  letter-spacing: 1.5px; color: var(--fg-subtle);
}
.sl-hint { font-family: var(--font-mono); font-size: 9px; font-weight: 500; letter-spacing: 1.2px; color: var(--fg-subtle); }
.ev-count {
  margin-left: auto;
  font-family: var(--font-mono); font-size: 10px;
  padding: 0 5px; border-radius: 8px;
  background: rgba(34, 211, 238, 0.12); color: var(--accent);
}

@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

@media (max-width: 1280px) {
  .speed-val { font-size: 32px; }
}
@media (max-width: 1120px) {
  .tele-grid { grid-template-columns: repeat(2, 1fr); }
  .speed-side .speed-sub { display: none; }
}
@media (max-width: 900px) {
  .panel-right {
    top: auto; bottom: var(--bottom-space);
    right: 12px;
    height: min(56vh, 470px);
    width: min(320px, calc(100vw - 24px));
    opacity: 0; pointer-events: none;
    transform: translateY(8px);
    transition: opacity 180ms ease-out, transform 180ms ease-out;
  }
  .panel-right.open { opacity: 1; transform: none; pointer-events: auto; }
}
</style>
