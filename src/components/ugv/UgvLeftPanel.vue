<script setup>
import AppIcon from '../AppIcon.vue'
import UgvVehicleCard from './UgvVehicleCard.vue'
import UgvCamGrid from './UgvCamGrid.vue'
import UgvLayerList from './UgvLayerList.vue'

defineProps({
  playState: { type: String, default: 'paused' },
  camMode: { type: String, default: 'follow' },
  layers: { type: Object, required: true },
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['update:camMode', 'toggle-layer'])
</script>

<template>
  <aside class="panel panel-left" :class="{ open }" aria-label="车辆与图层">
    <div class="panel-head">
      <AppIcon name="car" class="icon" :size="16" />
      <span class="title">车辆与图层</span>
      <span class="badge">UGV-014</span>
    </div>
    <div class="panel-body lp-body">
      <UgvVehicleCard :play-state="playState" />
      <UgvCamGrid :model-value="camMode" @update:model-value="emit('update:camMode', $event)" />
      <UgvLayerList :layers="layers" @toggle="emit('toggle-layer', $event)" />
      <div class="panel-foot">
        <span>WebGL 渲染</span>
        <span class="mono">DPR ≤ 2 · 夜景模式</span>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.panel-left {
  left: var(--side-gap); top: var(--panel-top);
  width: var(--left-w); bottom: var(--bottom-space);
  z-index: 20;
}
.lp-body { padding: 12px; }
.panel-foot {
  display: flex; justify-content: space-between;
  margin-top: 8px; padding-top: 8px;
  border-top: 1px solid var(--border);
  font-size: 10px; color: var(--fg-subtle);
}

@media (max-width: 900px) {
  .panel-left {
    top: auto; bottom: var(--bottom-space);
    left: 12px;
    height: min(56vh, 470px);
    width: min(320px, calc(100vw - 24px));
    opacity: 0; pointer-events: none;
    transform: translateY(8px);
    transition: opacity 180ms ease-out, transform 180ms ease-out;
  }
  .panel-left.open { opacity: 1; transform: none; pointer-events: auto; }
}
</style>
