/**
 * 无人车回放状态与播放控制（组合式函数）
 * 与 3D 场景解耦：只管理时间轴、机位、图层与遥测读数，供视图与各子组件共享。
 */
import { computed, reactive, ref } from 'vue'
import { clamp, fmtClock } from './math'
import { DURATION, START_CLOCK } from './route'
import { computeTelemetry } from './telemetry'
import { EVENTS } from './events'
import { CAM_LABELS, CAM_MODES, DEFAULT_LAYERS, ZOOM_RANGE } from './config'

export function useUgvPlayback(options = {}) {
  const {
    initialT = 63.5,
    initialCam = 'follow',
    initialPaused = false,
    reducedMotion = false,
  } = options

  const t = ref(clamp(initialT, 0, DURATION))
  const ended = ref(t.value >= DURATION - 0.001)
  const playing = ref(!initialPaused && !reducedMotion && !ended.value)
  const rate = ref(1)
  const camMode = ref(CAM_LABELS[initialCam] ? initialCam : 'follow')
  const zoom = ref(1)
  const orbit = reactive({ yaw: 0.62, pitch: 0.24 })
  const layers = reactive({ ...DEFAULT_LAYERS })
  const toast = ref('')

  const telemetry = computed(() => computeTelemetry(t.value))
  const playState = computed(() => (ended.value ? 'ended' : playing.value ? 'playing' : 'paused'))
  const progress = computed(() => clamp(t.value / DURATION, 0, 1))
  const camLabel = computed(() => CAM_LABELS[camMode.value])
  // 当前所处事件（最后一个已到达的事件）
  const activeEvent = computed(() => {
    let active = -1
    for (let i = 0; i < EVENTS.length; i++) {
      if (t.value >= EVENTS[i].t - 0.001) active = i
    }
    return active
  })

  let toastTimer = 0
  function showToast(message, duration = 1900) {
    toast.value = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast.value = '' }, duration)
  }

  /** 按真实帧间隔推进回放时间（倍速生效） */
  function advance(dt) {
    if (!playing.value) return
    const next = t.value + dt * rate.value
    if (next >= DURATION) {
      t.value = DURATION
      playing.value = false
      ended.value = true
      showToast('回放结束 · 已到站')
      return
    }
    t.value = next
  }

  function seek(value) {
    const prevEnded = ended.value
    t.value = clamp(value, 0, DURATION)
    ended.value = t.value >= DURATION - 0.001
    if (ended.value || prevEnded) playing.value = false
  }

  function togglePlay() {
    if (ended.value) {
      ended.value = false
      t.value = 0
      playing.value = true
    } else {
      playing.value = !playing.value
    }
  }

  function setRate(value) {
    rate.value = value
  }

  function jumpToEvent(index) {
    const e = EVENTS[index]
    if (!e) return
    seek(e.t)
    showToast(`已定位：${fmtClock(START_CLOCK + e.t)} ${e.short}`)
  }

  function setCamMode(mode) {
    if (!CAM_LABELS[mode]) return
    camMode.value = mode
    zoom.value = 1
    if (mode === 'free') {
      orbit.yaw = 0.62
      orbit.pitch = 0.24
    }
  }

  function zoomBy(factor) {
    const [min, max] = ZOOM_RANGE[camMode.value]
    zoom.value = clamp(zoom.value * factor, min, max)
  }

  function resetView() {
    zoom.value = 1
    if (camMode.value === 'free') {
      orbit.yaw = 0.62
      orbit.pitch = 0.24
    }
    showToast('已重置当前视角')
  }

  function setOrbit(dYaw, dPitch) {
    orbit.yaw += dYaw
    orbit.pitch = clamp(orbit.pitch + dPitch, -0.02, 1.05)
  }

  function toggleLayer(key) {
    if (!(key in layers)) return
    layers[key] = !layers[key]
  }

  return {
    // 状态
    t, playing, rate, ended, camMode, zoom, orbit, layers, toast,
    // 派生
    telemetry, playState, progress, camLabel, activeEvent, camModes: CAM_MODES,
    // 动作
    advance, seek, togglePlay, setRate, jumpToEvent, setCamMode, zoomBy,
    resetView, setOrbit, toggleLayer, showToast,
  }
}
