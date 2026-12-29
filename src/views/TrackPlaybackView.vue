<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  MglMap,
  MglRasterSource,
  MglRasterLayer,
  MglGeoJsonSource,
  MglFillLayer,
  MglLineLayer,
  MglSymbolLayer,
  MglNavigationControl,
  MglScaleControl,
  useMap,
} from 'vue-maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import 'vue-maplibre-gl/dist/vue-maplibre-gl.css'
import AppTopBar from '../components/AppTopBar.vue'
import AppIcon from '../components/AppIcon.vue'
import { useTheme } from '../composables/useTheme'
import {
  buildTrackSamples, getNoFlyZones, TRACK_BOUNDS,
  distanceMeters, circlePolygon,
} from '../mock'

// ---- 合规底图：天地图 WMTS（CGCS2000 / Web Mercator） ----
const tk = '50c74c4881cded63bb10adcba3a65021'
const makeTiles = (layer) =>
  [0, 1, 2, 3].map(
    (i) =>
      `https://t${i}.tianditu.gov.cn/DataServer?T=${layer}&x={x}&y={y}&l={z}&tk=${encodeURIComponent(tk)}`
  )
const baseStyles = [
  { key: 'vec', label: '矢量', base: 'vec_w', labelLayer: 'cva_w' },
  { key: 'img', label: '影像', base: 'img_w', labelLayer: 'cia_w' },
  { key: 'ter', label: '地形', base: 'ter_w', labelLayer: 'cta_w' },
]
const styleIndex = ref(0)
const activeStyle = computed(() => baseStyles[styleIndex.value])
const baseTiles = computed(() => makeTiles(activeStyle.value.base))
const labelTiles = computed(() => makeTiles(activeStyle.value.labelLayer))
// 国内合规底图须保留版权署名
const attribution = '© 国家地理信息公共服务平台 天地图'
const emptyStyle = { version: 8, sources: {}, layers: [] }

// ---- 轨迹数据：1 秒一个采样点 ----
const samples = buildTrackSamples()
const duration = samples.length - 1
const START_SECONDS = 9 * 3600 + 30 * 60
const routeData = {
  type: 'Feature',
  properties: { id: 'route' },
  geometry: { type: 'LineString', coordinates: samples.map((s) => s.coords) },
}
const emptyFeature = { type: 'Feature', properties: { id: 'none' }, geometry: { type: 'LineString', coordinates: [] } }

const { isDark } = useTheme()
// useMap() 返回响应式对象；在 MglMap 的父组件里不能解构 map，否则会永久拿到 undefined
const mapState = useMap()

// ---- 禁飞区：圆心 + 半径（米） ----
const zones = ref(getNoFlyZones())
const adding = ref(false)
const draft = ref(null)
const noflyData = computed(() => ({
  type: 'FeatureCollection',
  features: [...zones.value, ...(draft.value ? [draft.value] : [])].map((z) => ({
    type: 'Feature',
    properties: { id: z.id, label: `${z.name} · ${z.radius} m`, draft: !!z.isDraft },
    geometry: circlePolygon(z.center, z.radius),
  })),
}))

// ---- 回放状态 ----
const time = ref(0)
const playing = ref(false)
const rate = ref(16)
const rates = [1, 4, 8, 16, 32]
const current = ref({ coords: samples[0].coords, heading: 0, speed: 0, alt: 0, violation: false, nearest: Infinity })
let rafId = 0
let lastTs = 0

function clock(sec) {
  const total = START_SECONDS + Math.floor(sec)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(Math.floor(total / 3600) % 24)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`
}
const timeLabel = computed(() => clock(time.value))
const progress = computed(() => (duration ? (time.value / duration) * 100 : 0))
const isEnded = computed(() => time.value >= duration)

function tick(ts) {
  if (!playing.value) return
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 0
  lastTs = ts
  time.value = Math.min(time.value + dt * rate.value, duration)
  if (isEnded.value) {
    playing.value = false
    return
  }
  rafId = requestAnimationFrame(tick)
}

function play() {
  if (playing.value) return
  if (isEnded.value) time.value = 0
  playing.value = true
  lastTs = 0
  rafId = requestAnimationFrame(tick)
}
function pause() {
  playing.value = false
  cancelAnimationFrame(rafId)
}
function replay() {
  time.value = 0
  play()
}

// 把当前时刻写到地图：已飞航迹 + 飞行物位置
function render() {
  const map = mapState.map
  const i = Math.min(Math.floor(time.value), duration - 1)
  const f = time.value - i
  const a = samples[i]
  const b = samples[i + 1]
  const coords = [a.coords[0] + (b.coords[0] - a.coords[0]) * f, a.coords[1] + (b.coords[1] - a.coords[1]) * f]
  let dHeading = b.heading - a.heading
  if (dHeading > 180) dHeading -= 360
  if (dHeading < -180) dHeading += 360
  const heading = (a.heading + dHeading * f + 360) % 360
  const speed = a.speed + (b.speed - a.speed) * f
  const alt = a.alt + (b.alt - a.alt) * f

  let nearest = Infinity
  let violation = false
  for (const z of zones.value) {
    const edge = distanceMeters(coords, z.center) - z.radius
    nearest = Math.min(nearest, edge)
    if (edge <= 0) violation = true
  }
  current.value = { coords, heading, speed, alt, violation, nearest }

  map?.getSource('vehicle')?.setData({
    type: 'Feature',
    properties: { id: 'vehicle', heading, violation },
    geometry: { type: 'Point', coordinates: coords },
  })
  map?.getSource('flown')?.setData({
    type: 'Feature',
    properties: { id: 'flown' },
    geometry: { type: 'LineString', coordinates: [...samples.slice(0, i + 1).map((s) => s.coords), coords] },
  })
}
watch(time, render)
watch(noflyData, (data) => mapState.map?.getSource('nofly')?.setData(data))

// ---- 禁飞区增删 ----
function startAdd() {
  adding.value = true
  if (mapState.map) mapState.map.getCanvas().style.cursor = 'crosshair'
}
function cancelDraft() {
  draft.value = null
  adding.value = false
  if (mapState.map) mapState.map.getCanvas().style.cursor = ''
}
function saveDraft() {
  const d = draft.value
  if (!d) return
  zones.value = [
    ...zones.value,
    { id: `nf-${Date.now()}`, name: d.name || '未命名禁飞区', center: d.center, radius: Number(d.radius) || 1000 },
  ]
  cancelDraft()
  render()
}
function removeZone(id) {
  zones.value = zones.value.filter((z) => z.id !== id)
  render()
}

function onMapClick({ event }) {
  if (!adding.value || !event?.lngLat) return
  draft.value = {
    id: 'draft',
    isDraft: true,
    name: '新禁飞区',
    center: [event.lngLat.lng, event.lngLat.lat],
    radius: 1000,
  }
  adding.value = false
  if (mapState.map) mapState.map.getCanvas().style.cursor = ''
}

// ---- 飞行物图标：SDF 小三角（正北朝上，随航向旋转） ----
function makeTriangleImage(size = 64) {
  const data = new Uint8ClampedArray(size * size * 4)
  const [ax, ay, bx, by, cx, cy] = [32, 5, 12, 58, 52, 58]
  const segDist = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(px - x1 - t * dx, py - y1 - t * dy)
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const dist = Math.min(
        segDist(px, py, ax, ay, bx, by),
        segDist(px, py, bx, by, cx, cy),
        segDist(px, py, cx, cy, ax, ay)
      )
      const s1 = (bx - ax) * (py - ay) - (by - ay) * (px - ax)
      const s2 = (cx - bx) * (py - by) - (cy - by) * (px - bx)
      const s3 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx)
      const inside = (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)
      const value = Math.max(0, Math.min(1, 0.5 + (inside ? dist : -dist) / 8))
      const k = (y * size + x) * 4
      data[k] = data[k + 1] = data[k + 2] = 255
      data[k + 3] = Math.round(value * 255)
    }
  }
  return { width: size, height: size, data }
}

// ---- 深浅主题 + 底图类型决定地图调色 ----
const LIGHT_BASE = { 'raster-brightness-min': 0, 'raster-brightness-max': 1, 'raster-contrast': 0, 'raster-saturation': 0 }
const DARK_BASE_VEC = { 'raster-brightness-min': 0.25, 'raster-brightness-max': 0.62, 'raster-contrast': 0.15, 'raster-saturation': -0.35 }
const DARK_BASE_OTHER = { 'raster-brightness-min': 0.2, 'raster-brightness-max': 0.72, 'raster-contrast': 0.1, 'raster-saturation': -0.2 }
let themeApplied = false

function applyMapTheme() {
  const map = mapState.map
  if (!map?.getLayer('tdt-base')) return
  const darkMode = isDark.value
  const basePaint = darkMode
    ? (activeStyle.value.key === 'vec' ? DARK_BASE_VEC : DARK_BASE_OTHER)
    : LIGHT_BASE
  for (const layer of ['tdt-base', 'tdt-label']) {
    if (map.getLayer(layer)) {
      Object.entries(basePaint).forEach(([k, v]) => map.setPaintProperty(layer, k, v))
    }
  }
  const halo = darkMode ? '#0A0F1C' : '#FFFFFF'
  const muted = darkMode ? 'rgba(230,237,245,0.45)' : 'rgba(31,41,55,0.55)'
  if (map.getLayer('route-line')) map.setPaintProperty('route-line', 'line-color', muted)
  if (map.getLayer('nofly-label')) {
    map.setPaintProperty('nofly-label', 'text-halo-color', halo)
  }
  if (map.getLayer('vehicle-icon')) {
    map.setPaintProperty('vehicle-icon', 'icon-halo-color', halo)
    map.setPaintProperty('vehicle-icon', 'text-color', darkMode ? '#E6EDF5' : '#1F2937')
    map.setPaintProperty('vehicle-icon', 'text-halo-color', halo)
  }
  themeApplied = true
}

function switchBaseStyle(index) {
  styleIndex.value = index
  const { base, labelLayer } = activeStyle.value
  mapState.map?.getSource('tdt-base')?.setTiles(makeTiles(base))
  mapState.map?.getSource('tdt-label')?.setTiles(makeTiles(labelLayer))
  themeApplied = false
  applyMapTheme()
}
watch([isDark, activeStyle], () => {
  themeApplied = false
  applyMapTheme()
})

// 图层由子组件在 load 之后才挂载，所以在 load / styledata / idle 上补齐图标、主题与首帧
function syncMap() {
  const map = mapState.map
  if (!map) return
  if (!map.hasImage('vehicle-triangle')) map.addImage('vehicle-triangle', makeTriangleImage(), { sdf: true })
  if (!themeApplied) applyMapTheme()
  render()
}

function onMapLoad() {
  syncMap()
  mapState.map?.fitBounds(TRACK_BOUNDS, {
    padding: { top: 120, bottom: 190, left: 340, right: 60 },
    duration: 0,
  })
}

onBeforeUnmount(() => cancelAnimationFrame(rafId))

// ---- 图层样式 ----
const noflyFillPaint = {
  'fill-color': '#EF4444',
  'fill-opacity': ['case', ['==', ['get', 'draft'], true], 0.1, 0.25],
}
const nflyLinePaint = { 'line-color': '#EF4444', 'line-width': 2, 'line-opacity': 0.9, 'line-dasharray': [4, 3] }
const nflyLineLayout = { 'line-join': 'round' }
const zoneLabelLayout = { 'text-field': ['get', 'label'], 'text-size': 12, 'text-allow-overlap': true }
const zoneLabelPaint = { 'text-color': '#EF4444', 'text-halo-color': '#0A0F1C', 'text-halo-width': 1.5 }
const routePaint = { 'line-color': 'rgba(230,237,245,0.45)', 'line-width': 2, 'line-dasharray': [2, 3] }
const flownPaint = { 'line-color': '#22D3EE', 'line-width': 3, 'line-opacity': 0.95 }
const vehicleLayout = {
  'icon-image': 'vehicle-triangle',
  'icon-size': 0.8,
  'icon-rotate': ['get', 'heading'],
  'icon-rotation-alignment': 'map',
  'icon-allow-overlap': true,
  'icon-ignore-placement': true,
  'text-field': '巡检机-01',
  'text-size': 12,
  'text-offset': [0, 1.5],
  'text-anchor': 'top',
  'text-rotation-alignment': 'viewport',
  'text-allow-overlap': true,
}
const vehiclePaint = {
  'icon-color': ['case', ['==', ['get', 'violation'], true], '#EF4444', '#22D3EE'],
  'icon-halo-color': '#0A0F1C',
  'icon-halo-width': 1,
  'text-color': '#E6EDF5',
  'text-halo-color': '#0A0F1C',
  'text-halo-width': 1.5,
}
</script>

<template>
  <div class="module-root">
    <AppTopBar :online="1" :alerts="current.violation ? 1 : 0" search-placeholder="搜索飞行物 / 禁飞区" />

    <div class="map-stage">
      <MglMap
        :map-style="emptyStyle"
        :center="[116.357, 39.929]"
        :zoom="11"
        :attribution-control="{ compact: true }"
        @map:click="onMapClick"
        @map:load="onMapLoad"
        @map:styledata="syncMap"
        @map:idle="syncMap"
      >
        <MglRasterSource source-id="tdt-base" :tiles="baseTiles" :tile-size="256" :attribution="attribution">
          <MglRasterLayer layer-id="tdt-base" />
        </MglRasterSource>
        <MglRasterSource source-id="tdt-label" :tiles="labelTiles" :tile-size="256">
          <MglRasterLayer layer-id="tdt-label" />
        </MglRasterSource>

        <!-- 禁飞区：红色半透明填充 + 红色虚线边界 -->
        <MglGeoJsonSource source-id="nofly" :data="noflyData">
          <MglFillLayer layer-id="nofly-fill" :filter="['has', 'id']" :paint="noflyFillPaint" />
          <MglLineLayer layer-id="nofly-line" :filter="['has', 'id']" :layout="nflyLineLayout" :paint="nflyLinePaint" />
          <MglSymbolLayer layer-id="nofly-label" :filter="['has', 'id']" :layout="zoneLabelLayout" :paint="zoneLabelPaint" />
        </MglGeoJsonSource>

        <!-- 计划航线（虚线）与已飞航迹（实线） -->
        <MglGeoJsonSource source-id="route" :data="routeData">
          <MglLineLayer layer-id="route-line" :filter="['has', 'id']" :paint="routePaint" />
        </MglGeoJsonSource>
        <MglGeoJsonSource source-id="flown" :data="emptyFeature">
          <MglLineLayer layer-id="flown-line" :filter="['has', 'id']" :paint="flownPaint" />
        </MglGeoJsonSource>

        <!-- 飞行物：小三角，随航向旋转 -->
        <MglGeoJsonSource source-id="vehicle" :data="emptyFeature">
          <MglSymbolLayer layer-id="vehicle-icon" :filter="['has', 'id']" :layout="vehicleLayout" :paint="vehiclePaint" />
        </MglGeoJsonSource>

        <MglNavigationControl />
        <MglScaleControl />
      </MglMap>
    </div>

    <!-- 左侧：禁飞区管理 -->
    <aside class="panel zone-panel">
      <div class="panel-head">
        <AppIcon name="warning" class="icon" />
        <span class="title">禁飞区</span><span class="badge">{{ zones.length }}</span>
      </div>
      <div class="panel-body">
        <div v-for="z in zones" :key="z.id" class="zone-item">
          <div class="zone-info">
            <div class="zone-name">{{ z.name }}</div>
            <div class="zone-meta">{{ z.radius }} m · {{ z.center[0].toFixed(4) }}, {{ z.center[1].toFixed(4) }}</div>
          </div>
          <button class="icon-btn" type="button" title="删除" @click="removeZone(z.id)">
            <AppIcon name="close" :size="13" />
          </button>
        </div>
        <div v-if="!zones.length" class="zone-empty">暂无禁飞区</div>

        <div v-if="draft" class="draft-form">
          <div class="field">
            <span>名称</span>
            <input v-model="draft.name" type="text" maxlength="12" />
          </div>
          <div class="field">
            <span>半径</span>
            <input v-model.number="draft.radius" type="number" min="200" max="20000" step="100" />
            <span>m</span>
          </div>
          <div class="draft-actions">
            <button class="btn primary" type="button" @click="saveDraft">保存</button>
            <button class="btn" type="button" @click="cancelDraft">取消</button>
          </div>
        </div>
      </div>
      <div class="panel-foot">
        <button class="btn primary full" type="button" :disabled="!!draft" @click="startAdd">
          <AppIcon name="plus" :size="13" />{{ adding ? '请点击地图选择圆心' : '新增禁飞区' }}
        </button>
      </div>
    </aside>

    <!-- 右上：底图切换 -->
    <div class="map-tools">
      <button
        v-for="(item, i) in baseStyles" :key="item.key"
        class="btn" :class="{ active: styleIndex === i }"
        type="button" @click="switchBaseStyle(i)"
      >{{ item.label }}</button>
    </div>

    <!-- 闯入告警 -->
    <div v-if="current.violation" class="alert-bar">
      <AppIcon name="warning" :size="13" />
      <span>飞行物已进入禁飞区，请立即处置</span>
    </div>

    <!-- 底部：回放控制 -->
    <footer class="play-bar">
      <button class="play-btn" type="button" :title="playing ? '暂停' : '播放'" @click="playing ? pause() : play()">
        <AppIcon :name="playing ? 'pause' : 'play'" :size="13" />
      </button>
      <button class="btn" type="button" title="重播" @click="replay"><AppIcon name="rotate" :size="13" />重播</button>
      <select v-model.number="rate" class="sel" title="倍速">
        <option v-for="r in rates" :key="r" :value="r">{{ r }}x</option>
      </select>
      <span class="time mono">{{ timeLabel }}</span>
      <input v-model.number="time" class="slider" type="range" min="0" :max="duration" step="0.1" />
      <span class="time mono muted">总时长 {{ Math.round(duration / 60) }} 分钟</span>
      <div class="tele">
        <span>速度 <b class="mono">{{ current.speed.toFixed(1) }}</b> m/s</span>
        <span>高度 <b class="mono">{{ Math.round(current.alt) }}</b> m</span>
        <span>航向 <b class="mono">{{ Math.round(current.heading) }}</b>°</span>
        <span :class="{ danger: current.violation }">
          {{ current.violation ? '禁飞区内' : `距最近禁飞区 ${Math.max(0, Math.round(current.nearest))} m` }}
        </span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.map-stage { position: relative; height: 100%; width: 100%; }

.zone-panel { left: 16px; top: 72px; width: 300px; max-height: calc(100vh - 300px); }
.zone-item { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: var(--radius-md); border-left: 2px solid var(--danger); margin-bottom: 4px; background: var(--bg-hover); }
.zone-info { flex: 1; min-width: 0; }
.zone-name { font-size: 13px; font-weight: 500; }
.zone-meta { font-family: var(--font-mono); font-size: 11px; color: var(--fg-muted); margin-top: 2px; }
.icon-btn { width: 24px; height: 24px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; color: var(--fg-muted); background: transparent; border: none; border-radius: var(--radius-sm); cursor: pointer; }
.icon-btn:hover { color: var(--danger); background: var(--bg-elevated); }
.zone-empty { font-size: 12px; color: var(--fg-subtle); text-align: center; padding: 12px 0; }
.panel-foot { padding: 10px 12px; border-top: 1px solid var(--border); }

.draft-form { margin-top: 10px; padding: 10px; border: 1px dashed var(--border-strong); border-radius: var(--radius-md); }
.field { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; color: var(--fg-muted); }
.field input { flex: 1; min-width: 0; font-family: var(--font-ui); font-size: 12px; color: var(--fg); background: var(--bg-elevated); border: 1px solid var(--border-strong); border-radius: var(--radius-md); padding: 6px 8px; }
.draft-actions { display: flex; gap: 8px; }
.draft-actions .btn { flex: 1; }

.btn { font-family: var(--font-ui); font-size: 12px; color: var(--fg); background: var(--bg-elevated); border: 1px solid var(--border-strong); border-radius: var(--radius-md); padding: 7px 12px; cursor: pointer; transition: background 150ms ease-out; display: inline-flex; align-items: center; gap: 5px; }
.btn:hover { background: var(--bg-hover); }
.btn.active { color: var(--accent); border-color: var(--accent); }
.btn.primary { color: var(--accent); background: rgba(34, 211, 238, 0.12); border-color: rgba(34, 211, 238, 0.4); }
.btn.primary:disabled { opacity: 0.5; cursor: not-allowed; }
.btn.full { width: 100%; justify-content: center; }

.map-tools { position: absolute; top: 68px; right: 12px; z-index: 10; display: flex; gap: 8px; }
.alert-bar { position: absolute; top: 68px; left: 50%; transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 8px; padding: 8px 16px; font-size: 13px; font-weight: 500; color: var(--danger); background: var(--bg-elevated); border: 1px solid var(--danger); border-radius: 18px; animation: pulse 1.2s ease-in-out infinite; }

.play-bar { position: absolute; left: 332px; right: 24px; bottom: 20px; z-index: 20; display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: var(--panel-bg); border: 1px solid var(--border-strong); border-radius: var(--radius-lg); box-shadow: var(--panel-shadow); -webkit-backdrop-filter: var(--panel-blur); backdrop-filter: var(--panel-blur); font-size: 12px; color: var(--fg-muted); }
.play-btn { width: 32px; height: 32px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #fff; background: var(--primary); border: none; border-radius: 50%; cursor: pointer; box-shadow: 0 0 12px var(--primary-glow); }
.sel { font-family: var(--font-mono); font-size: 12px; color: var(--fg); background: var(--bg-elevated); border: 1px solid var(--border-strong); border-radius: var(--radius-md); padding: 6px 8px; cursor: pointer; }
.time { font-size: 13px; color: var(--accent); white-space: nowrap; }
.time.muted { color: var(--fg-subtle); font-size: 12px; }
.slider { flex: 1; min-width: 160px; accent-color: var(--accent); cursor: pointer; }
.tele { display: flex; gap: 14px; white-space: nowrap; }
.tele b { color: var(--fg); font-weight: 500; }
.tele .danger { color: var(--danger); font-weight: 500; }
</style>
