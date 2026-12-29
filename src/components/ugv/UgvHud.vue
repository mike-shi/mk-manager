<script setup>
import AppIcon from '../AppIcon.vue'

defineProps({
  camLabel: { type: String, default: '' },
  compassDeg: { type: Number, default: 0 },
  coordsText: { type: String, default: '' },
  altText: { type: String, default: '' },
  hdgText: { type: String, default: '' },
  fps: { type: Number, default: 60 },
  orbitTip: { type: Boolean, default: false },
})
const emit = defineEmits(['zoom-in', 'zoom-out', 'reset-view', 'screenshot', 'fullscreen', 'toggle-left', 'toggle-right'])
</script>

<template>
  <!-- 镜头角标 -->
  <div class="hud hud-cam">
    <span class="hud-rec"><i></i>PLAYBACK</span>
    <span class="hud-sep"></span>
    <span class="hud-cam-label">{{ camLabel }}</span>
    <span class="hud-sub">Three.js 场景 · 程序化夜间城市道路</span>
  </div>

  <!-- 罗盘 -->
  <div class="hud hud-compass" aria-hidden="true">
    <div class="compass-dial" :style="{ transform: `rotate(${compassDeg}deg)` }">
      <span class="c-n">N</span><span class="c-e">E</span><span class="c-s">S</span><span class="c-w">W</span>
    </div>
    <div class="compass-mark"></div>
    <div class="compass-core"></div>
  </div>

  <!-- 坐标与渲染读数 -->
  <div class="hud hud-coords" role="status" aria-live="off">
    <div class="coord-item">
      <span class="cl">LAT / LON</span><span class="cv mono">{{ coordsText }}</span>
    </div>
    <span class="coord-div"></span>
    <div class="coord-item">
      <span class="cl">ALT</span><span class="cv mono">{{ altText }}</span>
    </div>
    <span class="coord-div co-hide"></span>
    <div class="coord-item co-hide">
      <span class="cl">HDG</span><span class="cv mono">{{ hdgText }}</span>
    </div>
    <span class="coord-div"></span>
    <div class="coord-item">
      <span class="cl">RENDER</span><span class="cv mono">{{ fps }} fps</span>
    </div>
  </div>

  <!-- 视图工具 -->
  <div class="hud hud-tools" role="toolbar" aria-label="视图工具">
    <button class="tool-btn" type="button" title="拉近视角" aria-label="拉近视角" @click="emit('zoom-in')">+</button>
    <button class="tool-btn" type="button" title="拉远视角" aria-label="拉远视角" @click="emit('zoom-out')">−</button>
    <span class="tool-sep"></span>
    <button class="tool-btn" type="button" title="重置视角" aria-label="重置视角" @click="emit('reset-view')">
      <AppIcon name="rotate" :size="15" />
    </button>
    <span class="tool-sep"></span>
    <button class="tool-btn" type="button" title="导出当前画面 PNG" aria-label="导出当前画面 PNG" @click="emit('screenshot')">
      <AppIcon name="camera" :size="15" />
    </button>
    <button class="tool-btn" type="button" title="全屏" aria-label="切换全屏" @click="emit('fullscreen')">
      <AppIcon name="fullscreen" :size="15" />
    </button>
  </div>

  <div class="hud hud-tip" :class="{ show: orbitTip }">拖拽旋转视角 · 滚轮缩放</div>

  <!-- 移动端抽屉入口 -->
  <div class="mobile-bar">
    <button class="drawer-btn" type="button" @click="emit('toggle-left')">
      <AppIcon name="layers" :size="13" />图层
    </button>
    <button class="drawer-btn" type="button" @click="emit('toggle-right')">
      <AppIcon name="trajectory" :size="13" />遥测
    </button>
  </div>
</template>

<style scoped>
.hud,.mobile-bar {
  /* HUD 始终浮在夜间场景上：固定使用深色主题 Token，不随浅色主题变化 */
  --fg: #E6EDF5; --fg-muted: #8A95A8; --fg-subtle: #5A6478;
  --border: rgba(120, 160, 220, 0.12); --border-strong: rgba(120, 160, 220, 0.24);
  --bg-hover: #1A2235; --bg-elevated: #111827;
  --accent: #22D3EE; --accent-glow: rgba(34, 211, 238, 0.3);
  --primary: #FF8A1E; --primary-glow: rgba(255, 138, 30, 0.35);
}
.hud {
  position: absolute; z-index: 15;
  pointer-events: none;
  color: var(--fg);
}
.hud-cam {
  left: var(--edge-left); top: var(--panel-top);
  display: flex; align-items: center; gap: 8px;
  padding: 7px 12px;
  font-size: 11px;
  background: rgba(8, 13, 24, 0.68);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
}
.hud-cam::before, .hud-cam::after {
  content: ''; position: absolute; width: 7px; height: 7px;
  border: 1px solid rgba(34, 211, 238, 0.55);
  pointer-events: none;
}
.hud-cam::before { left: -1px; top: -1px; border-right: 0; border-bottom: 0; border-radius: 3px 0 0 0; }
.hud-cam::after { right: -1px; bottom: -1px; border-left: 0; border-top: 0; border-radius: 0 0 3px 0; }
.hud-rec {
  display: inline-flex; align-items: center; gap: 5px;
  font-family: var(--font-mono); font-size: 10px; font-weight: 600;
  letter-spacing: 0.6px; color: var(--primary);
}
.hud-rec i {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--primary); box-shadow: 0 0 8px var(--primary);
  animation: blink 1.8s ease-in-out infinite;
}
.hud-sep { width: 1px; height: 12px; background: var(--border-strong); }
.hud-cam-label { font-size: 11.5px; font-weight: 500; letter-spacing: 0.2px; }
.hud-sub {
  padding-left: 8px; border-left: 1px solid var(--border);
  font-size: 10px; color: var(--fg-subtle); letter-spacing: 0.2px;
}

.hud-compass {
  right: var(--edge-right); top: var(--panel-top);
  width: 68px; height: 68px; border-radius: 50%;
  background: radial-gradient(circle at 50% 42%, rgba(17, 26, 44, 0.92), rgba(7, 11, 21, 0.88));
  border: 1px solid var(--border-strong);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  box-shadow: inset 0 0 18px rgba(34, 211, 238, 0.08), 0 8px 24px rgba(0, 0, 0, 0.4);
}
.compass-dial { position: absolute; inset: 0; border-radius: 50%; will-change: transform; }
.compass-dial::before {
  content: ''; position: absolute; inset: 10px; border-radius: 50%;
  border: 1px dashed rgba(120, 160, 220, 0.22);
}
.compass-dial span {
  position: absolute; font-family: var(--font-mono); font-size: 9px; font-weight: 600;
  color: var(--fg-muted); line-height: 1;
}
.compass-dial .c-n { top: 6px; left: 50%; transform: translateX(-50%); color: var(--primary); font-size: 10px; }
.compass-dial .c-e { right: 6px; top: 50%; transform: translateY(-50%); }
.compass-dial .c-s { bottom: 6px; left: 50%; transform: translateX(-50%); }
.compass-dial .c-w { left: 6px; top: 50%; transform: translateY(-50%); }
.compass-mark {
  position: absolute; left: 50%; top: 23px; width: 0; height: 0;
  transform: translateX(-50%);
  border-left: 4px solid transparent; border-right: 4px solid transparent;
  border-top: 6px solid var(--accent);
  filter: drop-shadow(0 0 4px rgba(34, 211, 238, 0.8));
}
.compass-core {
  position: absolute; left: 50%; top: 50%; width: 5px; height: 5px;
  border-radius: 50%; background: var(--fg); transform: translate(-50%, -50%);
  box-shadow: 0 0 6px rgba(255, 255, 255, 0.5);
}

.hud-coords {
  left: var(--edge-left); top: calc(var(--panel-top) + 41px);
  display: flex; align-items: center; gap: 12px;
  padding: 8px 13px;
  background: rgba(8, 13, 24, 0.7);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  white-space: nowrap;
}
.coord-item { display: flex; align-items: center; gap: 7px; }
.coord-item .cl {
  font-family: var(--font-mono); font-size: 9px; letter-spacing: 1px;
  color: var(--fg-subtle);
}
.coord-item .cv { font-size: 11.5px; color: var(--fg); font-variant-numeric: tabular-nums; }
.coord-div { width: 1px; height: 14px; background: var(--border); }

.hud-tools {
  right: var(--edge-right); bottom: var(--bottom-space);
  display: flex; flex-direction: column; gap: 5px;
  padding: 6px;
  background: rgba(8, 13, 24, 0.72);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  pointer-events: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}
.tool-btn {
  width: 34px; height: 34px;
  display: flex; align-items: center; justify-content: center;
  border-radius: var(--radius-md); border: 1px solid transparent;
  background: rgba(17, 24, 39, 0.7); color: var(--fg-muted);
  font-family: var(--font-mono); font-size: 17px; line-height: 1;
  cursor: pointer;
  transition: all 150ms ease-out;
}
.tool-btn:hover { color: var(--fg); background: var(--bg-hover); border-color: var(--border-strong); }
.tool-btn:active { transform: scale(0.93); }
.tool-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.tool-sep { height: 1px; background: var(--border); margin: 1px 4px; }

.hud-tip {
  left: 50%; transform: translateX(-50%);
  bottom: var(--bottom-space);
  display: none;
  padding: 6px 12px;
  font-size: 11px; color: var(--fg-muted);
  background: rgba(8, 13, 24, 0.78);
  border: 1px solid var(--border);
  border-radius: 6px;
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
}
.hud-tip.show { display: block; }

.mobile-bar { display: none; position: absolute; z-index: 16; top: 66px; right: 12px; gap: 6px; }
.drawer-btn {
  display: none; align-items: center; gap: 5px;
  padding: 7px 10px; font-size: 11px;
  background: rgba(8, 13, 24, 0.82); color: var(--fg);
  border: 1px solid var(--border-strong); border-radius: var(--radius-md);
  cursor: pointer;
}
.drawer-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

@media (max-width: 1280px) {
  .hud-sub { display: none; }
}
@media (max-width: 1120px) {
  .hud-coords .coord-item.co-hide, .coord-div.co-hide { display: none; }
}
@media (max-width: 900px) {
  .drawer-btn { display: inline-flex; }
  .mobile-bar { display: flex; }
  .hud-cam { left: 12px; top: 64px; }
  .hud-coords, .hud-compass { display: none; }
  .hud-tools { right: 12px; bottom: var(--bottom-space); flex-direction: row; }
  .tool-sep { width: 1px; height: auto; margin: 4px 1px; }
  .hud-tip { bottom: calc(var(--bottom-space) + 46px); }
}
@media (max-width: 640px) {
  .hud-cam { display: none; }
}
</style>
