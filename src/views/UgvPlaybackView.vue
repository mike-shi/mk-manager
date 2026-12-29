<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppTopBar from '../components/AppTopBar.vue'
import UgvHud from '../components/ugv/UgvHud.vue'
import UgvLeftPanel from '../components/ugv/UgvLeftPanel.vue'
import UgvTelemetryPanel from '../components/ugv/UgvTelemetryPanel.vue'
import UgvTimeline from '../components/ugv/UgvTimeline.vue'
import { UgvScene } from '../ugv/scene/UgvScene'
import { useUgvPlayback } from '../ugv/useUgvPlayback'
import { EVENTS } from '../ugv/events'
import { DURATION, START_CLOCK, groundPoint } from '../ugv/route'
import { fmtClock } from '../ugv/math'
import { CAM_LABELS, VEHICLE } from '../ugv/config'

// ---------------- 初始化参数（支持 ?t=秒&cam=top&paused=1 便于走查） ----------------
const route = useRoute()
const queryT = Number.parseFloat(String(route.query.t ?? ''))
const queryCam = typeof route.query.cam === 'string' && CAM_LABELS[route.query.cam] ? route.query.cam : 'follow'
const queryPaused = route.query.paused === '1' || route.query.paused === 'true'
const prefersReduced = typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const pb = useUgvPlayback({
  initialT: Number.isFinite(queryT) ? queryT : 63.5,
  initialCam: queryCam,
  initialPaused: queryPaused,
  reducedMotion: prefersReduced,
})
const { t, rate, camMode, zoom, orbit, layers, telemetry, playState, camLabel, activeEvent, toast } = pb

// 事件 pin 的世界锚点与时钟文案（静态，只算一次）
const eventPoints = EVENTS.map((e) => groundPoint(e.s, e.lat, 0.12))
const eventClocks = EVENTS.map((e) => fmtClock(START_CLOCK + e.t))

// ---------------- DOM 引用与局部状态 ----------------
const rootEl = ref(null)
const canvasEl = ref(null)
const carTagEl = ref(null)
const pinEls = []
const compassDeg = ref(0)
const fps = ref(60)
const leftOpen = ref(false)
const rightOpen = ref(false)
const grabbing = ref(false)

// ---------------- 场景与帧循环 ----------------
let engine = null
let raf = 0
let lastTs = 0
let resizeObserver = null
let dragging = null

function syncLayers() {
  engine?.setLayers({ ...layers })
}

function updateOverlays() {
  if (!engine) return
  const pose = engine.pose
  const tag = carTagEl.value
  if (tag) {
    const c = engine.project(pose.pos[0], 2.95, pose.pos[2])
    tag.style.visibility = c.visible ? 'visible' : 'hidden'
    tag.style.transform = `translate3d(${c.x.toFixed(1)}px, ${(c.y - 8).toFixed(1)}px, 0) translate(-50%, -100%)`
  }
  const { w, h } = engine.size
  for (let i = 0; i < eventPoints.length; i++) {
    const el = pinEls[i]
    if (!el) continue
    const p = eventPoints[i]
    const s = engine.project(p[0], p[1], p[2])
    const onScreen = s.visible && s.x > -40 && s.x < w + 40 && s.y > -20 && s.y < h + 20
    el.style.visibility = onScreen ? 'visible' : 'hidden'
    el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000))
  lastTs = now
  pb.advance(dt)
  if (engine) {
    engine.update(dt, t.value, { camMode: camMode.value, zoom: zoom.value, orbit })
    engine.render(dt)
    compassDeg.value = -engine.stats.camYaw
    if (engine.stats.fps !== fps.value) fps.value = engine.stats.fps
    updateOverlays()
  }
  raf = requestAnimationFrame(frame)
}

// ---------------- 交互：滚轮缩放 / 自由机位拖拽 ----------------
function onWheel(e) {
  pb.zoomBy(e.deltaY > 0 ? 0.9 : 1.1)
}

function onPointerDown(e) {
  if (camMode.value !== 'free') return
  dragging = { id: e.pointerId, x: e.clientX, y: e.clientY }
  grabbing.value = true
  canvasEl.value?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e) {
  if (!dragging || e.pointerId !== dragging.id) return
  const dx = e.clientX - dragging.x
  const dy = e.clientY - dragging.y
  dragging.x = e.clientX
  dragging.y = e.clientY
  pb.setOrbit(-dx * 0.006, dy * 0.005)
}

function onPointerUp(e) {
  if (!dragging || e.pointerId !== dragging.id) return
  dragging = null
  grabbing.value = false
  canvasEl.value?.releasePointerCapture?.(e.pointerId)
}

// ---------------- 全局快捷键 ----------------
function isTypingTarget(el) {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function onKeydown(e) {
  if (isTypingTarget(e.target)) return
  const target = e.target
  if (e.code === 'Space' || e.key === ' ') {
    // 焦点在按钮 / 链接 / 滑块上时交给原生行为，避免重复触发
    if (target?.closest?.('button, a, [role="slider"], [role="switch"]')) return
    e.preventDefault()
    pb.togglePlay()
    return
  }
  if (target?.closest?.('[role="slider"], input, textarea')) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    const step = e.shiftKey ? 15 : 5
    pb.seek(t.value + (e.key === 'ArrowRight' ? step : -step))
  } else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    pb.seek(e.key === 'Home' ? 0 : DURATION)
  }
}

// ---------------- 导出 / 全屏 / 抽屉 ----------------
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function takeScreenshot() {
  if (!engine) return
  const blob = await engine.capture()
  if (!blob) {
    pb.showToast('当前环境不支持导出画面')
    return
  }
  const stamp = fmtClock(START_CLOCK + t.value).replace(/:/g, '')
  downloadBlob(blob, `${VEHICLE.id}-${stamp}.png`)
  pb.showToast('已导出当前画面 PNG')
}

function exportSummary() {
  const tel = telemetry.value
  const summary = {
    vehicle: { id: VEHICLE.id, model: VEHICLE.model },
    task: { id: VEHICLE.task, route: VEHICLE.route, date: VEHICLE.date, durationSec: DURATION },
    window: { start: fmtClock(START_CLOCK), end: fmtClock(START_CLOCK + DURATION) },
    snapshot: {
      clock: fmtClock(START_CLOCK + t.value),
      elapsedSec: Number(t.value.toFixed(1)),
      progressPct: Math.round((t.value / DURATION) * 100),
    },
    telemetry: {
      speedKmh: Number(tel.speed.toFixed(1)),
      headingDeg: Math.round(tel.heading),
      steerDeg: Number(tel.steer.toFixed(1)),
      accelMs2: Number(tel.acc.toFixed(2)),
      batteryPct: Number(tel.battery.toFixed(1)),
      mileageKm: Number(tel.mileage.toFixed(2)),
      lat: Number(tel.lat.toFixed(6)),
      lon: Number(tel.lon.toFixed(6)),
      altitudeM: Number(tel.alt.toFixed(1)),
    },
    events: EVENTS.map((e) => ({
      time: fmtClock(START_CLOCK + e.t),
      elapsedSec: e.t,
      kind: e.kind,
      title: e.title,
      status: t.value >= e.t - 0.001 ? 'done' : 'pending',
    })),
  }
  downloadBlob(
    new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }),
    `${VEHICLE.id}-playback-summary.json`,
  )
  pb.showToast('已导出回放摘要 JSON')
}

function toggleFullscreen() {
  const el = rootEl.value
  if (!el) return
  if (document.fullscreenElement) document.exitFullscreen?.()
  else el.requestFullscreen?.().catch(() => pb.showToast('当前环境不支持全屏'))
}

function toggleLeft() {
  leftOpen.value = !leftOpen.value
  if (leftOpen.value) rightOpen.value = false
}
function toggleRight() {
  rightOpen.value = !rightOpen.value
  if (rightOpen.value) leftOpen.value = false
}

function onResize() {
  engine?.resize(window.innerWidth, window.innerHeight)
}

// ---------------- 生命周期 ----------------
onMounted(() => {
  const canvas = canvasEl.value
  engine = new UgvScene(canvas, { reducedMotion: prefersReduced })
  engine.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight)
  syncLayers()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (engine) engine.resize(canvas.clientWidth, canvas.clientHeight)
    })
    resizeObserver.observe(canvas)
  } else {
    window.addEventListener('resize', onResize)
  }
  window.addEventListener('keydown', onKeydown)
  lastTs = performance.now()
  raf = requestAnimationFrame(frame)
  // 开发环境挂载调试句柄，便于走查场景状态（生产构建会被静态剔除）
  if (import.meta.env.DEV) window.__ugv = { engine, playback: pb }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKeydown)
  if (resizeObserver) resizeObserver.disconnect()
  else window.removeEventListener('resize', onResize)
  engine?.dispose()
  engine = null
  if (import.meta.env.DEV) delete window.__ugv
})

watch(() => ({ ...layers }), syncLayers)
</script>

<template>
  <div ref="rootEl" class="module-root ugv-page">
    <!-- Three.js 场景画布 -->
    <canvas
      ref="canvasEl" class="scene-canvas"
      :class="{ 'is-free': camMode === 'free', 'is-grabbing': grabbing }"
      aria-label="无人车行驶轨迹三维场景（Three.js 实时渲染）"
      @wheel.prevent="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    ></canvas>
    <div class="scene-vignette" aria-hidden="true"></div>

    <!-- 画布上的 HTML 标注：车辆标签 + 事件 pin -->
    <div class="scene-overlays">
      <div ref="carTagEl" class="car-tag">
        <span class="ct-dot"></span>UGV-014<i>·</i><b>{{ telemetry.speedText }} km/h</b>
      </div>
      <div :style="{ display: layers.events ? 'block' : 'none' }">
        <button
          v-for="(e, i) in EVENTS" :key="i"
          :ref="(el) => (pinEls[i] = el)"
          type="button" class="ev-pin"
          :class="{
            'is-done': i < activeEvent,
            'is-active': i === activeEvent,
            'is-far': i !== activeEvent && Math.abs(e.s - telemetry.s) > 90,
          }"
          :data-kind="e.kind"
          :aria-label="`跳转到 ${eventClocks[i]} ${e.title}`"
          @click="pb.jumpToEvent(i)"
        >
          <span class="ev-pin-inner">
            <span class="pin-label">
              <span class="pl-time">{{ eventClocks[i].slice(0, 5) }}</span>
              <span class="pl-dot"></span>{{ e.short }}
            </span>
            <span class="pin-line"></span>
            <span class="pin-foot"></span>
          </span>
        </button>
      </div>
    </div>

    <AppTopBar
      :online="24" :alerts="1"
      online-label="在线车辆" search-placeholder="搜索车辆 / 任务 / 事件"
    />

    <UgvHud
      :cam-label="camLabel"
      :compass-deg="compassDeg"
      :coords-text="telemetry.coordsText"
      :alt-text="telemetry.altText"
      :hdg-text="telemetry.headingText"
      :fps="fps"
      :orbit-tip="camMode === 'free'"
      @zoom-in="pb.zoomBy(0.9)"
      @zoom-out="pb.zoomBy(1.1)"
      @reset-view="pb.resetView"
      @screenshot="takeScreenshot"
      @fullscreen="toggleFullscreen"
      @toggle-left="toggleLeft"
      @toggle-right="toggleRight"
    />

    <UgvLeftPanel
      :open="leftOpen"
      :play-state="playState"
      :cam-mode="camMode"
      :layers="layers"
      @update:cam-mode="pb.setCamMode"
      @toggle-layer="pb.toggleLayer"
    />

    <UgvTelemetryPanel
      :open="rightOpen"
      :telemetry="telemetry"
      :t="t"
      @jump="pb.jumpToEvent"
    />

    <UgvTimeline
      :t="t"
      :play-state="playState"
      :rate="rate"
      @toggle-play="pb.togglePlay"
      @set-rate="pb.setRate"
      @seek="pb.seek"
      @export="exportSummary"
    />

    <div class="toast" :class="{ show: !!toast }" role="status" aria-live="polite">{{ toast }}</div>
  </div>
</template>

<style scoped>
.ugv-page {
  --panel-top: 72px;
  --left-w: 292px;
  --right-w: 322px;
  --side-gap: 16px;
  --tl-h: 160px;
  --tl-bottom: 12px;
  --bottom-space: calc(var(--tl-h) + var(--tl-bottom) + 14px);
  --edge-left: calc(var(--side-gap) + var(--left-w) + 20px);
  --edge-right: calc(var(--side-gap) + var(--right-w) + 20px);
  position: absolute; inset: 0;
  overflow: hidden;
  background: #050810;
}
.ugv-page button { font-family: var(--font-ui); }
.ugv-page :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

/* ===== 3D 舞台 ===== */
.scene-canvas {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  display: block;
  z-index: 0;
  background: #060b15;
  touch-action: none;
  outline: none;
}
.scene-canvas.is-free { cursor: grab; }
.scene-canvas.is-grabbing { cursor: grabbing; }
.scene-vignette {
  position: absolute; inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 54%, transparent 48%, rgba(3, 6, 13, 0.55) 100%),
    linear-gradient(180deg, rgba(4, 7, 14, 0.62) 0, transparent 20%, transparent 76%, rgba(4, 7, 14, 0.62) 100%);
}

/* ===== 画布上的 HTML 标注 ===== */
.scene-overlays,.toast {
  /* 画布标注与轻提示浮在夜间场景上：固定深色 Token */
  --fg: #E6EDF5; --fg-muted: #8A95A8; --fg-subtle: #5A6478;
  --border: rgba(120, 160, 220, 0.12); --border-strong: rgba(120, 160, 220, 0.24);
  --accent: #22D3EE; --accent-glow: rgba(34, 211, 238, 0.3);
  --primary: #FF8A1E; --primary-glow: rgba(255, 138, 30, 0.35);
}
.scene-overlays {
  position: absolute; inset: 0;
  z-index: 6;
  overflow: hidden;
  pointer-events: none;
}
.car-tag {
  position: absolute; left: 0; top: 0;
  display: flex; align-items: center; gap: 5px;
  padding: 4px 9px;
  font-family: var(--font-mono); font-size: 10px; font-weight: 600;
  letter-spacing: 0.3px; color: #fff; white-space: nowrap;
  background: rgba(8, 13, 24, 0.84);
  border: 1px solid rgba(255, 138, 30, 0.55);
  border-radius: 5px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45), 0 0 12px rgba(255, 138, 30, 0.18);
  will-change: transform;
}
.car-tag::after {
  content: ''; position: absolute; left: 50%; top: 100%;
  width: 1px; height: 12px;
  background: linear-gradient(rgba(255, 138, 30, 0.75), transparent);
}
.car-tag .ct-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--primary); box-shadow: 0 0 6px var(--primary);
}
.car-tag b { font-weight: 600; color: #ffd9b0; }
.car-tag i { opacity: 0.4; font-style: normal; }

.ev-pin {
  position: absolute; left: 0; top: 0;
  width: 0; height: 0;
  padding: 0; border: 0; background: none; color: inherit;
  cursor: pointer; pointer-events: auto;
  will-change: transform;
  --dot: var(--accent);
  --glow: rgba(34, 211, 238, 0.45);
}
.ev-pin[data-kind="success"] { --dot: #22C55E; --glow: rgba(34, 197, 94, 0.45); }
.ev-pin[data-kind="warning"] { --dot: #F59E0B; --glow: rgba(245, 158, 11, 0.45); }
.ev-pin[data-kind="orange"] { --dot: #FF8A1E; --glow: rgba(255, 138, 30, 0.5); }
.ev-pin[data-kind="info"] { --dot: #22D3EE; --glow: rgba(34, 211, 238, 0.45); }
.ev-pin-inner {
  position: absolute; left: 0; bottom: 0;
  transform: translateX(-50%);
  display: flex; flex-direction: column; align-items: center;
  pointer-events: auto;
}
.pin-label {
  display: flex; align-items: center; gap: 5px;
  padding: 3px 8px;
  border-radius: 4px;
  background: rgba(8, 13, 24, 0.84);
  border: 1px solid var(--border-strong);
  font-size: 10px; color: var(--fg); white-space: nowrap;
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  transition: border-color 150ms ease-out, opacity 150ms ease-out, box-shadow 150ms ease-out;
}
.pin-label .pl-time { font-family: var(--font-mono); font-size: 9px; color: var(--fg-muted); }
.pin-label .pl-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--dot); box-shadow: 0 0 6px var(--dot);
}
.pin-line {
  width: 0; height: var(--stem, 36px);
  border-left: 1px dashed rgba(160, 190, 230, 0.55);
}
.pin-foot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--dot); box-shadow: 0 0 8px var(--dot);
  margin-top: -2px;
}
.ev-pin.is-done .pin-label { opacity: 0.42; }
.ev-pin.is-done .pin-line { border-color: rgba(140, 160, 190, 0.22); }
.ev-pin.is-done .pin-foot { opacity: 0.55; box-shadow: none; }
.ev-pin.is-active .pin-label {
  border-color: var(--dot);
  color: #fff;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.06) inset, 0 0 16px var(--glow);
}
.ev-pin.is-far .pin-label { display: none; }
.ev-pin:hover .pin-label { border-color: var(--dot); color: #fff; opacity: 1; }
.ev-pin:focus-visible { outline: none; }
.ev-pin:focus-visible .pin-label { outline: 2px solid var(--accent); outline-offset: 2px; }

/* ===== 轻提示 ===== */
.toast {
  position: absolute; left: 50%; bottom: calc(var(--bottom-space) + 10px);
  transform: translate(-50%, 8px);
  z-index: 60; padding: 8px 14px;
  font-size: 12px; color: var(--fg);
  background: rgba(10, 16, 30, 0.94);
  border: 1px solid var(--border-strong); border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  opacity: 0; pointer-events: none;
  transition: opacity 180ms ease-out, transform 180ms ease-out;
  white-space: nowrap;
}
.toast.show { opacity: 1; transform: translate(-50%, 0); }

/* ===== 响应式布局变量 ===== */
@media (max-width: 1280px) {
  .ugv-page { --left-w: 264px; --right-w: 296px; }
}
@media (max-width: 1120px) {
  .ugv-page { --left-w: 242px; --right-w: 270px; --side-gap: 12px; }
}
@media (max-width: 900px) {
  .ugv-page { --tl-h: 150px; }
}
@media (max-width: 640px) {
  .ugv-page { --tl-h: 156px; --tl-bottom: 8px; --side-gap: 8px; }
}

@media (prefers-reduced-motion: reduce) {
  .ugv-page .toast { transition-duration: 0.001ms; }
}
</style>
