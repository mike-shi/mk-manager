<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '../AppIcon.vue'
import { EVENTS } from '../../ugv/events'
import { START_CLOCK } from '../../ugv/route'
import { fmtClock } from '../../ugv/math'

const props = defineProps({
  t: { type: Number, default: 0 },
})
const emit = defineEmits(['jump'])

const listEl = ref(null)
const itemEls = []

const activeIndex = computed(() => {
  let active = -1
  for (let i = 0; i < EVENTS.length; i++) {
    if (props.t >= EVENTS[i].t - 0.001) active = i
  }
  return active
})
const isDone = (i) => props.t >= EVENTS[i].t - 0.001
const clockOf = (e) => fmtClock(START_CLOCK + e.t)

// 当前事件切换时，把对应条目滚动到可视区域
watch(activeIndex, async (idx) => {
  if (idx < 0) return
  await nextTick()
  const el = itemEls[idx]
  const list = listEl.value
  if (!el || !list) return
  const top = el.offsetTop
  const bottom = top + el.offsetHeight
  if (top < list.scrollTop) list.scrollTop = Math.max(0, top - 4)
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4
})
</script>

<template>
  <div ref="listEl" class="event-list">
    <button
      v-for="(e, i) in EVENTS" :key="i"
      :ref="(el) => (itemEls[i] = el)"
      type="button" class="ev-item"
      :class="{ done: isDone(i), active: activeIndex === i }"
      :data-kind="e.kind"
      @click="emit('jump', i)"
    >
      <span class="ev-time mono">{{ clockOf(e) }}</span>
      <span class="ev-node" aria-hidden="true"><i></i></span>
      <span class="ev-body">
        <span class="ev-title">{{ e.title }}</span>
        <span class="ev-desc">{{ e.desc }}</span>
      </span>
      <AppIcon name="chevronRight" class="ev-go" :size="12" :stroke-width="2.4" />
    </button>
  </div>
</template>

<style scoped>
.event-list {
  position: relative;
  display: flex; flex-direction: column;
  margin: 0 -4px;
  max-height: 252px; overflow-y: auto;
  scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent;
}
.ev-item {
  position: relative;
  display: grid; grid-template-columns: 50px 14px minmax(0, 1fr) 12px;
  align-items: flex-start; gap: 8px;
  padding: 6px 6px;
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  background: transparent; color: inherit;
  text-align: left; cursor: pointer;
  transition: background 150ms ease-out, border-color 150ms ease-out;
  --k: var(--accent);
  --kglow: rgba(34, 211, 238, 0.4);
}
.ev-item[data-kind="success"] { --k: #22C55E; --kglow: rgba(34, 197, 94, 0.4); }
.ev-item[data-kind="warning"] { --k: #F59E0B; --kglow: rgba(245, 158, 11, 0.4); }
.ev-item[data-kind="orange"] { --k: #FF8A1E; --kglow: rgba(255, 138, 30, 0.45); }
.ev-item[data-kind="info"] { --k: #22D3EE; --kglow: rgba(34, 211, 238, 0.4); }
.ev-item:hover { background: var(--bg-hover); }
.ev-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.ev-time { padding-top: 2px; font-size: 10px; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
.ev-node { position: relative; align-self: stretch; display: flex; justify-content: center; padding-top: 4px; }
.ev-node::before {
  content: ''; position: absolute; left: 50%; top: -8px; bottom: -8px;
  width: 1px; background: var(--border-strong); transform: translateX(-50%);
}
.ev-item:first-child .ev-node::before { top: 6px; }
.ev-item:last-child .ev-node::before { bottom: calc(100% - 8px); }
.ev-node i {
  position: relative; z-index: 1;
  width: 9px; height: 9px; border-radius: 50%;
  background: var(--bg-hover); border: 1.5px solid var(--fg-subtle);
  transition: all 160ms ease-out;
}
.ev-item.done .ev-node i { background: var(--k); border-color: var(--k); }
.ev-item.active .ev-node i { background: var(--k); border-color: var(--k); box-shadow: 0 0 10px var(--kglow); }
.ev-body { display: flex; flex-direction: column; min-width: 0; }
.ev-title { font-size: 12px; font-weight: 500; line-height: 1.4; color: var(--fg-muted); }
.ev-item.done .ev-title { color: var(--fg); }
.ev-item.active .ev-title { color: var(--fg); }
.ev-desc {
  display: none;
  margin-top: 2px;
  font-size: 10.5px; line-height: 1.5; color: var(--fg-muted);
}
.ev-item.active .ev-desc { display: block; }
.ev-item.active {
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.065), rgba(255, 255, 255, 0.015));
  border-color: rgba(120, 160, 220, 0.26);
}
.ev-item.active::before {
  content: ''; position: absolute; left: 0; top: 8px; bottom: 8px;
  width: 2px; border-radius: 2px;
  background: var(--k); box-shadow: 0 0 8px var(--kglow);
}
.ev-go { margin-top: 3px; color: var(--fg-subtle); opacity: 0; transition: opacity 150ms ease-out; }
.ev-item:hover .ev-go, .ev-item.active .ev-go { opacity: 1; }

@media (max-width: 640px) {
  .ev-desc { font-size: 10px; }
}
</style>
