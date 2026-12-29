<script setup>
import { computed, ref } from 'vue'
import { clamp, fmtClock, fmtDur } from '../../ugv/math'
import { DURATION, START_CLOCK } from '../../ugv/route'
import { EVENTS, KIND_COLOR, KIND_GLOW } from '../../ugv/events'

const props = defineProps({
  t: { type: Number, default: 0 },
  duration: { type: Number, default: DURATION },
})
const emit = defineEmits(['seek'])

const trackEl = ref(null)
const railEl = ref(null)
const scrubbing = ref(false)
let activePointer = null

const pct = computed(() => clamp(props.t / props.duration, 0, 1) * 100)
const clockStr = computed(() => fmtClock(START_CLOCK + props.t))

// 刻度：起点、每 30 秒整点、终点
const ticks = computed(() => {
  const marks = [{ sec: START_CLOCK, atStart: true }]
  let next = Math.ceil((START_CLOCK + 1) / 30) * 30
  while (next < START_CLOCK + props.duration - 2) {
    marks.push({ sec: next })
    next += 30
  }
  marks.push({ sec: START_CLOCK + props.duration, atEnd: true })
  return marks.map((m) => ({
    ...m,
    label: fmtClock(m.sec),
    left: `${((m.sec - START_CLOCK) / props.duration) * 100}%`,
  }))
})

const events = EVENTS.map((e) => ({
  ...e,
  left: `${(e.t / props.duration) * 100}%`,
  clock: fmtClock(START_CLOCK + e.t),
  color: KIND_COLOR[e.kind],
  glow: KIND_GLOW[e.kind],
}))

function seekByClientX(clientX) {
  const rail = railEl.value
  if (!rail) return
  const rect = rail.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = clamp((clientX - rect.left) / rect.width, 0, 1)
  emit('seek', ratio * props.duration)
}

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return
  activePointer = e.pointerId
  scrubbing.value = true
  trackEl.value?.setPointerCapture?.(e.pointerId)
  seekByClientX(e.clientX)
}

function onPointerMove(e) {
  if (!scrubbing.value || e.pointerId !== activePointer) return
  seekByClientX(e.clientX)
}

function onPointerUp(e) {
  if (e.pointerId !== activePointer) return
  scrubbing.value = false
  activePointer = null
  trackEl.value?.releasePointerCapture?.(e.pointerId)
}

function onKeydown(e) {
  let next = null
  const step = e.shiftKey ? 15 : 5
  switch (e.key) {
    case 'ArrowLeft': case 'ArrowDown': next = props.t - step; break
    case 'ArrowRight': case 'ArrowUp': next = props.t + step; break
    case 'Home': next = 0; break
    case 'End': next = props.duration; break
    case 'PageDown': next = props.t - 15; break
    case 'PageUp': next = props.t + 15; break
    default: return
  }
  e.preventDefault()
  e.stopPropagation()
  emit('seek', clamp(next, 0, props.duration))
}
</script>

<template>
  <div
    ref="trackEl"
    class="tl-track" :class="{ scrubbing }"
    role="slider" tabindex="0" aria-label="回放进度"
    :aria-valuemin="0" :aria-valuemax="duration"
    :aria-valuenow="t.toFixed(1)"
    :aria-valuetext="`${fmtDur(t)} / ${fmtDur(duration)}`"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @keydown="onKeydown"
  >
    <div class="tl-inner">
      <div class="tl-ticks">
        <span
          v-for="m in ticks" :key="m.sec" class="tl-tick"
          :style="{ left: m.left, transform: m.atStart ? 'translateX(0)' : m.atEnd ? 'translateX(-100%)' : 'translateX(-50%)' }"
        >{{ m.label }}</span>
      </div>
      <div ref="railEl" class="tl-rail">
        <div class="tl-fill" :style="{ width: `${pct}%` }"></div>
        <div class="tl-ev-layer">
          <button
            v-for="(e, i) in events" :key="i"
            type="button" class="tl-ev"
            :class="{ active: Math.abs(e.t - t) < 0.6 }"
            :style="{ left: e.left, '--k': e.color, '--kglow': e.glow }"
            :aria-label="`跳转到 ${e.clock} ${e.title}`"
            @pointerdown.stop
            @click.stop="emit('seek', e.t)"
          >
            <span class="tl-ev-tip">{{ e.clock }} · {{ e.short }}</span>
          </button>
        </div>
        <div class="tl-knob" :style="{ left: `${pct}%` }">
          <span class="tl-bubble mono">{{ clockStr }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tl-track {
  position: relative; flex: 1; min-height: 58px;
  padding: 6px 8px 0;
  cursor: pointer; touch-action: none; outline: none;
}
.tl-track:focus-visible .tl-rail { box-shadow: 0 0 0 2px rgba(34, 211, 238, 0.35); }
.tl-inner { position: relative; height: 100%; }
.tl-ticks { position: absolute; left: 0; right: 0; top: 0; height: 14px; }
.tl-tick {
  position: absolute; top: 0;
  font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle);
  letter-spacing: 0.2px; white-space: nowrap; line-height: 1;
}
.tl-tick::after {
  content: ''; display: block; width: 1px; height: 4px;
  margin: 3px auto 0; background: var(--border-strong);
}
@media (max-width: 640px) {
  /* 小屏时间轴标签较密：隔一个显示一个，但保留首尾两个刻度 */
  .tl-tick:nth-child(2), .tl-tick:nth-child(4), .tl-tick:nth-child(6) { display: none; }
}
.tl-rail {
  position: absolute; left: 0; right: 0; top: 42px; height: 8px;
  border-radius: 99px;
  background: rgba(120, 160, 220, 0.13);
  box-shadow: 0 0 0 1px rgba(120, 160, 220, 0.08) inset;
}
.tl-fill {
  position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
  border-radius: 99px;
  background: linear-gradient(90deg, rgba(255, 138, 30, 0.72), var(--primary));
  box-shadow: 0 0 14px rgba(255, 138, 30, 0.45);
}
.tl-ev-layer { position: absolute; left: 0; right: 0; top: 0; bottom: 0; }
.tl-ev {
  position: absolute; top: 50%; width: 12px; height: 12px; padding: 0;
  border-radius: 50%; border: 2px solid #0a0f1c;
  background: var(--k, var(--accent));
  transform: translate(-50%, -50%);
  cursor: pointer; z-index: 2;
  transition: transform 130ms ease-out, box-shadow 130ms ease-out;
}
.tl-ev::before { content: ''; position: absolute; inset: -8px; }
.tl-ev:hover { transform: translate(-50%, -50%) scale(1.35); }
.tl-ev.active {
  transform: translate(-50%, -50%) scale(1.25);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.14), 0 0 12px var(--kglow, rgba(34, 211, 238, 0.5));
  z-index: 4;
}
.tl-ev-tip {
  position: absolute; left: 50%; bottom: 20px;
  transform: translateX(-50%);
  padding: 4px 8px; border-radius: 4px;
  background: #0b111e; border: 1px solid var(--border-strong);
  color: var(--fg); font-size: 10px; font-family: var(--font-ui); white-space: nowrap;
  display: none; pointer-events: none;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  z-index: 10;
}
.tl-ev:hover .tl-ev-tip, .tl-ev:focus-visible .tl-ev-tip { display: block; }
.tl-ev:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.tl-knob {
  position: absolute; top: 50%; left: 0%; z-index: 5;
  width: 16px; height: 16px; border-radius: 50%;
  background: #fff; border: 3px solid var(--primary);
  transform: translate(-50%, -50%);
  box-shadow: 0 0 0 4px rgba(255, 138, 30, 0.16), 0 0 16px rgba(255, 138, 30, 0.5);
  cursor: grab;
}
.tl-track.scrubbing .tl-knob {
  cursor: grabbing;
  box-shadow: 0 0 0 6px rgba(255, 138, 30, 0.18), 0 0 20px rgba(255, 138, 30, 0.7);
}
.tl-bubble {
  position: absolute; left: 50%; bottom: 22px;
  transform: translateX(-50%);
  padding: 3px 7px; border-radius: 4px;
  background: #0b111e; border: 1px solid rgba(255, 138, 30, 0.45);
  font-size: 10px; color: #ffd9b0; white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
.tl-bubble::after {
  content: ''; position: absolute; left: 50%; top: 100%;
  transform: translateX(-50%);
  border: 4px solid transparent; border-top-color: #0b111e;
}
</style>
