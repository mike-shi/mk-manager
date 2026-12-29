<script setup>
import AppIcon from '../AppIcon.vue'
import { LAYER_DEFS } from '../../ugv/config'

defineProps({
  layers: { type: Object, required: true },
})
const emit = defineEmits(['toggle'])
</script>

<template>
  <div>
    <div class="section-row">
      <span>场景图层</span><span class="sl-hint">LAYERS</span>
    </div>
    <div class="layer-list">
      <button
        v-for="l in LAYER_DEFS" :key="l.key"
        type="button" class="layer-row" role="switch"
        :aria-checked="String(!!layers[l.key])"
        :data-layer="l.key"
        @click="emit('toggle', l.key)"
      >
        <span class="lr-icon"><AppIcon :name="l.icon" :size="15" :stroke-width="1.8" /></span>
        <span class="lr-info">
          <span class="lr-name">{{ l.name }}</span>
          <span class="lr-meta">{{ l.meta }}</span>
        </span>
        <span class="switch" aria-hidden="true"><i></i></span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.section-row {
  display: flex; align-items: center; gap: 6px;
  padding: 10px 2px 5px;
  font-size: 10px; font-weight: 600; text-transform: uppercase;
  letter-spacing: 1.5px; color: var(--fg-subtle);
}
.sl-hint {
  margin-left: auto;
  font-family: var(--font-mono); font-size: 9px; font-weight: 500;
  letter-spacing: 1.2px; color: var(--fg-subtle);
}
.layer-list { display: flex; flex-direction: column; gap: 2px; }
.layer-row {
  display: flex; align-items: center; gap: 9px;
  width: 100%; padding: 5px 6px;
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  background: transparent; color: inherit;
  text-align: left; cursor: pointer;
  transition: background 150ms ease-out, border-color 150ms ease-out;
}
.layer-row:hover { background: var(--bg-hover); }
.layer-row:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.lr-icon {
  width: 28px; height: 28px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-radius: var(--radius-sm);
  background: rgba(120, 160, 220, 0.08);
  border: 1px solid var(--border);
  color: var(--fg-muted);
  transition: all 150ms ease-out;
}
.lr-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.lr-name { font-size: 12px; color: var(--fg); }
.lr-meta {
  font-size: 10px; color: var(--fg-subtle);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.switch {
  position: relative; flex-shrink: 0;
  width: 30px; height: 17px; border-radius: 9px;
  background: rgba(120, 160, 220, 0.16);
  border: 1px solid var(--border);
  transition: all 180ms ease-out;
}
.switch i {
  position: absolute; left: 2px; top: 2px;
  width: 11px; height: 11px; border-radius: 50%;
  background: #6b778d;
  transition: all 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.layer-row[aria-checked="true"] .switch { background: rgba(34, 211, 238, 0.28); border-color: rgba(34, 211, 238, 0.42); }
.layer-row[aria-checked="true"] .switch i { left: 15px; background: var(--accent); box-shadow: 0 0 8px var(--accent-glow); }
.layer-row[aria-checked="true"] .lr-icon {
  color: var(--accent);
  background: rgba(34, 211, 238, 0.10);
  border-color: rgba(34, 211, 238, 0.22);
}
.layer-row[data-layer="trajectory"][aria-checked="true"] .lr-icon,
.layer-row[data-layer="events"][aria-checked="true"] .lr-icon {
  color: var(--primary);
  background: rgba(255, 138, 30, 0.10);
  border-color: rgba(255, 138, 30, 0.26);
}
</style>
