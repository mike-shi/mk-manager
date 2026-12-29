<script setup>
import { computed } from 'vue'
import AppIcon from '../AppIcon.vue'
import { VEHICLE } from '../../ugv/config'

const props = defineProps({
  playState: { type: String, default: 'paused' },
})

const chip = computed(() => {
  if (props.playState === 'playing') return { cls: '', text: '回放中' }
  if (props.playState === 'ended') return { cls: 'ended', text: '已完成' }
  return { cls: 'paused', text: '已暂停' }
})
</script>

<template>
  <div>
    <div class="veh-card">
      <div class="veh-avatar" aria-hidden="true">
        <AppIcon name="car" :size="26" :stroke-width="1.7" />
      </div>
      <div class="veh-info">
        <div class="veh-name">
          {{ VEHICLE.id }}
          <span class="veh-chip" :class="chip.cls"><i></i>{{ chip.text }}</span>
        </div>
        <div class="veh-meta">{{ VEHICLE.model }}</div>
        <div class="veh-task">配送任务 <b>{{ VEHICLE.task }}</b> · {{ VEHICLE.route }}</div>
      </div>
    </div>

    <div class="veh-kpis" aria-label="任务概况">
      <div><span>行程</span><b class="mono">{{ VEHICLE.distance }}<small>km</small></b></div>
      <div><span>时长</span><b class="mono">03:20</b></div>
      <div><span>均速</span><b class="mono">{{ VEHICLE.avgSpeed }}<small>km/h</small></b></div>
    </div>
  </div>
</template>

<style scoped>
.veh-card {
  display: flex; gap: 10px; padding: 10px;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(255, 138, 30, 0.24);
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(255, 138, 30, 0.13), transparent 55%),
    linear-gradient(135deg, var(--bg-elevated), var(--bg-hover));
}
.veh-avatar {
  width: 46px; height: 46px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-radius: 10px;
  background: rgba(255, 138, 30, 0.12);
  border: 1px solid rgba(255, 138, 30, 0.32);
  color: var(--primary);
  box-shadow: inset 0 0 16px rgba(255, 138, 30, 0.12);
}
.veh-info { min-width: 0; flex: 1; }
.veh-name { display: flex; align-items: center; gap: 7px; font-size: 14px; font-weight: 600; }
.veh-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 6px; border-radius: 10px;
  font-size: 10px; font-weight: 500;
  background: rgba(34, 197, 94, 0.12); color: var(--success);
}
.veh-chip i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.veh-chip.paused { background: rgba(245, 158, 11, 0.12); color: var(--warning); }
.veh-chip.ended { background: rgba(34, 211, 238, 0.12); color: var(--accent); }
.veh-meta { margin-top: 3px; font-size: 11px; color: var(--fg-muted); }
.veh-task { margin-top: 4px; font-size: 11px; color: var(--fg-muted); }
.veh-task b { font-family: var(--font-mono); font-weight: 500; color: var(--fg); }

.veh-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; }
.veh-kpis > div {
  display: flex; flex-direction: column; gap: 2px;
  padding: 6px 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}
.veh-kpis span { font-size: 10px; color: var(--fg-subtle); }
.veh-kpis b { font-size: 14px; font-weight: 600; color: var(--fg); line-height: 1.15; }
.veh-kpis small { margin-left: 2px; font-size: 9px; font-weight: 400; color: var(--fg-muted); }

@media (max-width: 1280px) {
  .veh-kpis b { font-size: 13px; }
}
@media (max-width: 1120px) {
  .veh-kpis, .veh-meta { display: none; }
}
</style>
