<script setup>
import { computed } from 'vue'
import AppIcon from '../AppIcon.vue'
import UgvTimelineTrack from './UgvTimelineTrack.vue'
import { DURATION, START_CLOCK } from '../../ugv/route'
import { fmtClock, fmtDur } from '../../ugv/math'
import { LEGEND, RATES, VEHICLE } from '../../ugv/config'

const props = defineProps({
  t: { type: Number, default: 0 },
  playState: { type: String, default: 'paused' },
  rate: { type: Number, default: 1 },
})
const emit = defineEmits(['toggle-play', 'set-rate', 'seek', 'export'])

const curTime = computed(() => fmtClock(START_CLOCK + props.t))
const totalTime = fmtClock(START_CLOCK + DURATION)
const pct = computed(() => Math.round((props.t / DURATION) * 100))
const remain = computed(() => fmtDur(DURATION - props.t))
const playLabel = computed(() => (
  props.playState === 'playing' ? '暂停回放' : props.playState === 'ended' ? '重新播放回放' : '播放回放'
))
</script>

<template>
  <footer class="tl-bar" aria-label="回放控制与时间轴">
    <div class="tl-top">
      <button
        class="play-btn" type="button" :data-state="playState"
        :aria-label="playLabel" title="播放 / 暂停（空格）"
        @click="emit('toggle-play')"
      >
        <AppIcon v-if="playState === 'playing'" name="pause" :size="18" :stroke-width="2.6" />
        <AppIcon v-else-if="playState === 'ended'" name="replay" :size="18" :stroke-width="2.4" />
        <AppIcon v-else name="play" :size="18" :stroke-width="2.2" />
      </button>

      <div class="tl-meta">
        <div class="tl-title">配送任务 {{ VEHICLE.task }} <span class="tl-route">{{ VEHICLE.route }}</span></div>
        <div class="tl-sub">
          <span class="tl-date">{{ VEHICLE.date }}</span>
          <span class="tl-clock mono"><b>{{ curTime }}</b> / <span>{{ totalTime }}</span></span>
        </div>
      </div>

      <div class="tl-center">
        <span class="tl-label">倍速</span>
        <div class="rate-group" role="group" aria-label="回放倍速">
          <button
            v-for="r in RATES" :key="r.value"
            type="button" class="rate-btn" :class="{ active: rate === r.value }"
            :aria-pressed="rate === r.value"
            @click="emit('set-rate', r.value)"
          >{{ r.label }}</button>
        </div>
      </div>

      <div class="tl-right">
        <div class="tl-progress">
          <span class="mono">{{ pct }}%</span><span class="sep">·</span>剩余 <span class="mono">{{ remain }}</span>
        </div>
        <button class="tl-export" type="button" title="导出回放摘要 JSON" @click="emit('export')">
          <AppIcon name="download" :size="14" />
          导出摘要
        </button>
      </div>
    </div>

    <UgvTimelineTrack :t="t" :duration="DURATION" @seek="emit('seek', $event)" />

    <div class="tl-bottom">
      <div class="tl-legend">
        <span v-for="l in LEGEND" :key="l.kind"><i class="dot" :class="l.kind"></i>{{ l.label }}</span>
      </div>
      <div class="tl-hint">
        <kbd>Space</kbd> 播放 / 暂停 <kbd>←</kbd><kbd>→</kbd> ±5 s <kbd>Home</kbd> / <kbd>End</kbd> 首尾
      </div>
    </div>
  </footer>
</template>

<style scoped>
.tl-bar {
  /* 播放器底栏压在场景之上，固定深色 Token（浅色主题下仍保持深色控制条） */
  --fg: #E6EDF5; --fg-muted: #8A95A8; --fg-subtle: #5A6478;
  --border: rgba(120, 160, 220, 0.12); --border-strong: rgba(120, 160, 220, 0.24);
  --bg-deep: #050810; --bg-hover: #1A2235; --bg-elevated: #111827;
  --accent: #22D3EE; --accent-glow: rgba(34, 211, 238, 0.3);
  --primary: #FF8A1E; --primary-glow: rgba(255, 138, 30, 0.35);
  --success: #22C55E; --warning: #F59E0B;
  position: absolute; left: var(--side-gap); right: var(--side-gap); bottom: var(--tl-bottom);
  height: var(--tl-h); z-index: 40;
  display: flex; flex-direction: column; gap: 2px;
  padding: 10px 16px 8px;
  background: linear-gradient(180deg, rgba(13, 20, 35, 0.93), rgba(7, 11, 21, 0.96));
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xl);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(120, 160, 220, 0.05) inset;
  -webkit-backdrop-filter: var(--panel-blur); backdrop-filter: var(--panel-blur);
}
.tl-top { display: flex; align-items: center; gap: 14px; height: 42px; flex-shrink: 0; }
.play-btn {
  width: 40px; height: 40px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%; border: none; cursor: pointer;
  background: linear-gradient(135deg, var(--primary), #ff6a00);
  color: #0a0f1c;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.16) inset, 0 6px 20px rgba(255, 138, 30, 0.35);
  transition: transform 150ms ease-out, box-shadow 200ms ease-out, filter 150ms ease-out;
}
.play-btn:hover { transform: scale(1.05); filter: brightness(1.06); box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.2) inset, 0 8px 24px rgba(255, 138, 30, 0.5); }
.play-btn:active { transform: scale(0.95); }
.play-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.tl-meta { display: flex; flex-direction: column; gap: 2px; min-width: 196px; }
.tl-title { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--fg); white-space: nowrap; }
.tl-route {
  padding: 1px 6px; border-radius: 9px;
  font-size: 10px; font-weight: 500; color: var(--accent);
  background: rgba(34, 211, 238, 0.1); border: 1px solid rgba(34, 211, 238, 0.2);
}
.tl-sub { display: flex; align-items: center; gap: 8px; font-size: 10px; color: var(--fg-subtle); white-space: nowrap; }
.tl-clock { font-size: 11px; color: var(--fg-muted); }
.tl-clock b { font-size: 12px; font-weight: 600; color: var(--primary); letter-spacing: 0.3px; }
.tl-center { display: flex; align-items: center; gap: 8px; margin-left: 6px; }
.tl-label { font-size: 10px; letter-spacing: 1px; color: var(--fg-subtle); }
.rate-group {
  display: flex; gap: 2px; padding: 2px;
  background: rgba(10, 15, 28, 0.7);
  border: 1px solid var(--border); border-radius: var(--radius-md);
}
.rate-btn {
  min-width: 38px; height: 26px; padding: 0 8px;
  border-radius: 4px; border: 1px solid transparent;
  background: transparent; color: var(--fg-muted);
  font-family: var(--font-mono); font-size: 11px; cursor: pointer;
  transition: all 130ms ease-out;
}
.rate-btn:hover { color: var(--fg); background: var(--bg-hover); }
.rate-btn.active { color: #0a0f1c; background: var(--accent); font-weight: 600; box-shadow: 0 0 12px rgba(34, 211, 238, 0.3); }
.rate-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.tl-right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.tl-progress { font-size: 11px; color: var(--fg-subtle); white-space: nowrap; }
.tl-progress .mono { color: var(--fg); }
.tl-progress .sep { opacity: 0.4; margin: 0 3px; }
.tl-export {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 10px; font-size: 11px; white-space: nowrap;
  color: var(--fg); background: var(--bg-elevated);
  border: 1px solid var(--border-strong); border-radius: var(--radius-md);
  cursor: pointer; transition: all 150ms ease-out;
}
.tl-export:hover { background: var(--bg-hover); border-color: var(--accent); color: var(--accent); }
.tl-export:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.tl-bottom {
  display: flex; align-items: center; justify-content: space-between;
  height: 16px; flex-shrink: 0;
  font-size: 10px; color: var(--fg-subtle);
}
.tl-legend { display: flex; gap: 14px; }
.tl-legend span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.tl-legend .dot { width: 6px; height: 6px; border-radius: 50%; }
.tl-legend .dot.success { background: var(--success); }
.tl-legend .dot.warning { background: var(--warning); }
.tl-legend .dot.orange { background: var(--primary); }
.tl-legend .dot.info { background: var(--accent); }
.tl-hint { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.tl-hint kbd {
  margin-left: 5px; padding: 1px 5px;
  font-family: var(--font-mono); font-size: 9px; color: var(--fg-muted);
  background: var(--bg-hover); border: 1px solid var(--border); border-radius: 3px;
}

@media (max-width: 1120px) {
  .tl-center .tl-label { display: none; }
  .tl-hint { display: none; }
  .tl-progress { display: none; }
}
@media (max-width: 900px) {
  .tl-export { display: none; }
  .tl-meta { min-width: 0; }
  .tl-title { font-size: 12px; }
  .tl-legend { gap: 9px; }
}
@media (max-width: 640px) {
  .tl-bar { padding: 9px 10px 7px; }
  .tl-top { gap: 8px; }
  .tl-title .tl-route, .tl-sub .tl-date { display: none; }
  .rate-btn { min-width: 30px; padding: 0 5px; }
  .tl-center { margin-left: 0; }
  .tl-legend span:nth-child(n+4) { display: none; }
}
</style>
