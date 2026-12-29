<script setup>
import AppIcon from '../AppIcon.vue'
import { CAM_MODES } from '../../ugv/config'

defineProps({
  modelValue: { type: String, default: 'follow' },
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div>
    <div class="section-row">
      <span>镜头视角</span><span class="sl-hint">CAMERA</span>
    </div>
    <div class="cam-grid" role="group" aria-label="镜头视角">
      <button
        v-for="m in CAM_MODES" :key="m.key"
        type="button" class="cam-btn" :class="{ active: modelValue === m.key }"
        :aria-pressed="modelValue === m.key"
        @click="emit('update:modelValue', m.key)"
      >
        <AppIcon :name="m.icon" :size="20" :stroke-width="1.8" />
        <span class="cb-name">{{ m.name }}</span>
        <span class="cb-en">{{ m.en }}</span>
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
.cam-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.cam-btn {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 8px 2px 6px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--fg-muted);
  cursor: pointer;
  transition: all 150ms ease-out;
}
.cam-btn :deep(svg) { margin-bottom: 2px; }
.cb-name { font-size: 11px; color: var(--fg-muted); }
.cb-en {
  font-family: var(--font-mono); font-size: 8px; letter-spacing: 0.8px;
  color: var(--fg-subtle);
}
.cam-btn:hover { border-color: var(--border-strong); background: var(--bg-hover); color: var(--fg); }
.cam-btn.active {
  border-color: rgba(34, 211, 238, 0.45);
  background: rgba(34, 211, 238, 0.10);
  box-shadow: 0 0 0 1px rgba(34, 211, 238, 0.18) inset, 0 0 16px rgba(34, 211, 238, 0.08);
}
.cam-btn.active :deep(svg), .cam-btn.active .cb-name { color: var(--accent); }
.cam-btn.active .cb-en { color: rgba(34, 211, 238, 0.72); }
.cam-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

@media (max-width: 1120px) {
  .cb-en { display: none; }
}
</style>
