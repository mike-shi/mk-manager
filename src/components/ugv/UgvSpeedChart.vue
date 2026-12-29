<script setup>
import { computed } from 'vue'
import { DURATION, speedAt } from '../../ugv/route'

const props = defineProps({
  t: { type: Number, default: 0 },
})

// 与设计稿一致的坐标：viewBox 288×60，纵轴 54 为 0 km/h，22 km/h 映射到 4
const W = 288
const BASE_Y = 54
const SPAN = 50
const MAX_SPEED = 22

const linePath = computed(() => {
  const pts = []
  for (let t = 0; t <= DURATION; t += 2) {
    const x = (t / DURATION) * W
    const y = BASE_Y - (speedAt(t) / MAX_SPEED) * SPAN
    pts.push(`${pts.length ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return pts.join(' ')
})
const areaPath = computed(() => `${linePath.value} L${W} ${BASE_Y} L0 ${BASE_Y} Z`)

const playheadX = computed(() => Math.min(W, Math.max(0, (props.t / DURATION) * W)))
const dotY = computed(() => BASE_Y - Math.min(1, speedAt(props.t) / MAX_SPEED) * SPAN)
</script>

<template>
  <div class="chart-block">
    <div class="chart-head"><span>速度曲线</span><span class="mono">峰值 21 km/h · 200 s</span></div>
    <svg class="speed-chart" viewBox="0 0 288 60" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="ugvChartAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.30" />
          <stop offset="100%" stop-color="#22D3EE" stop-opacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="14" x2="288" y2="14" stroke="rgba(120,160,220,0.10)" stroke-dasharray="3 4" />
      <line x1="0" y1="34" x2="288" y2="34" stroke="rgba(120,160,220,0.10)" stroke-dasharray="3 4" />
      <line x1="0" y1="54" x2="288" y2="54" stroke="rgba(120,160,220,0.18)" />
      <path :d="areaPath" fill="url(#ugvChartAreaFill)" />
      <path :d="linePath" fill="none" stroke="#22D3EE" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
      <line :x1="playheadX" y1="2" :x2="playheadX" y2="58" stroke="#FF8A1E" stroke-width="1" vector-effect="non-scaling-stroke" opacity="0.85" />
      <circle :cx="playheadX" :cy="dotY" r="2.6" fill="#fff" stroke="#FF8A1E" stroke-width="1.6" vector-effect="non-scaling-stroke" />
    </svg>
  </div>
</template>

<style scoped>
.chart-block {
  margin-top: 10px; padding: 8px 10px 4px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}
.chart-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px; font-size: 10px; color: var(--fg-muted); }
.chart-head .mono { font-size: 9px; color: var(--fg-subtle); }
.speed-chart { display: block; width: 100%; height: 56px; overflow: visible; }
</style>
