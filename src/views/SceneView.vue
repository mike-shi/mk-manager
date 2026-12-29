<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { message, Switch as ASwitch, Slider as ASlider, Button as AButton, Tooltip as ATooltip } from 'ant-design-vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import AppTopBar from '../components/AppTopBar.vue'
import AppIcon from '../components/AppIcon.vue'
import {
  SCENE_CENTER, SCENE_FOCUS, TIANDITU_TK, SCENE_TILESETS, TERRAIN_URL,
  PLAYBACK_WINDOW, BASE_LAYER_KEYS, MODEL_LAYER_KEYS,
  getLayerGroups, VIEW_PRESETS as viewPresets, TOOLS as tools,
  PLAYBACK_RATES as playbackRates, TIMELINE_EVENTS as events, TIMELINE_TICKS as timelineTicks,
  getSceneNoFlyZones as getNoFlyZones, getHeightLimitZones, getTempZones,
  getPois, POI_TYPES, getAdsbTargets, ADSB_TYPES, getWeatherField,
} from '../mock'

/* ============================== 基础状态 ============================== */

const rootEl = ref(null)
const cesiumEl = ref(null)
const layerGroups = ref(getLayerGroups())
const activePreset = ref(-1)
const altitude = ref(46)
const activeTool = ref('pan')
const activeRate = ref('4x')
const playing = ref(false)
const roaming = ref(false)
const progressPercent = ref(0)
const currentTimeLabel = ref(PLAYBACK_WINDOW.startText.slice(11))

const viewState = reactive({
  lonText: '113.9408°E',
  latText: '22.5266°N',
  altText: '2.4 km',
  heading: 0,
  pitch: -45,
  scaleText: '200 m',
  fps: 0,
  frameMs: 0,
})

const allLayers = computed(() => layerGroups.value.flatMap((group) => group.layers))
const enabledCount = computed(() => allLayers.value.filter((layer) => layer.on).length)
const totalCount = computed(() => allLayers.value.length)

/* ============================== 常量与工具 ============================== */

const RATE_MULTIPLIER = { '1x': 1, '2x': 2, '4x': 4, '实时': 1 }
const ALT_TICKS = [5, 1000, 10000, 100000]
// 瓦片加载优化：限制全局/单域名并发，切换底图时防抖后再启用新底图
const TILE_MAX_REQUESTS = 8
const TILE_MAX_REQUESTS_PER_SERVER = 2
const IMAGERY_SWITCH_DEBOUNCE = 160
const MIN_ZOOM_DISTANCE = 2
const MAX_ZOOM_DISTANCE = 120000
const BASE_LAYERS = {
  satellite: ['img_w', 'cia_w'],
  terrain: ['ter_w', 'cta_w'],
  vector: ['vec_w', 'cva_w'],
}
const MEASURE_TOOLS = ['ruler', 'area', 'sight']
const TOOL_CURSORS = {
  pan: 'grab', zoom: 'zoom-in', rotate: 'move',
  ruler: 'crosshair', area: 'crosshair', sight: 'crosshair',
}

function altitudeToHeight(pct) {
  const clamped = Math.min(100, Math.max(0, pct))
  const seg = (clamped / 100) * (ALT_TICKS.length - 1)
  const index = Math.min(Math.floor(seg), ALT_TICKS.length - 2)
  const t = seg - index
  const from = Math.log10(ALT_TICKS[index])
  const to = Math.log10(ALT_TICKS[index + 1])
  return 10 ** (from + t * (to - from))
}

function formatAltitude(height) {
  if (height >= 1000) {
    const digits = height >= 10000 ? 0 : 1
    return `${(height / 1000).toFixed(digits)} km`
  }
  return `${Math.round(height)} m`
}

function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`
}

function formatArea(area) {
  if (area >= 1e6) return `${(area / 1e6).toFixed(2)} km²`
  if (area >= 1e4) return `${(area / 1e4).toFixed(2)} 公顷`
  return `${Math.round(area)} ㎡`
}

function sphericalRingArea(coords) {
  const radius = 6378137
  const rad = Math.PI / 180
  let total = 0
  for (let i = 0; i < coords.length; i += 1) {
    const [lon1, lat1] = coords[i]
    const [lon2, lat2] = coords[(i + 1) % coords.length]
    total += (lon2 - lon1) * rad * (2 + Math.sin(lat1 * rad) + Math.sin(lat2 * rad))
  }
  return (Math.abs(total) * radius * radius) / 2
}

function niceDistance(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return 1
  const base = 10 ** Math.floor(Math.log10(meters))
  const fraction = meters / base
  const nice = fraction >= 5 ? 5 : fraction >= 2 ? 2 : 1
  return nice * base
}

function formatScale(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)} km`
  if (meters >= 1) return `${Math.round(meters)} m`
  return `${Math.max(1, Math.round(meters * 100))} cm`
}

function formatClockTime(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

const altitudeLabel = computed(() => formatAltitude(altitudeToHeight(altitude.value)))

/* ============================== Cesium 运行时 ============================== */

let viewer = null
let adsbStart = null
let clockStart = null
let clockStop = null
let totalPlaybackSeconds = 1
let removeClockTick = null
let removePostRender = null
let removeRoamPreRender = null
let measureHandler = null
let canvasPointerDown = null
let lastUiUpdate = 0
let fpsFrames = 0
let fpsWindowStart = 0
let lastFrameStamp = 0
let frameMs = 16.7
let imagerySwitchTimer = null
let toolDrag = null

const dataSources = {}
const baseImagery = {}
const tilesetRecords = new Map()
const tilesetTasks = new Map()

// 漫游状态
let roamFrame = null
let roamHeading = 0
let lastRoamStamp = 0

// 测量状态
const measureState = {
  points: [],
  markers: [],
  shapeEntity: null,
  labelEntity: null,
  segmentTotal: 0,
}

/* ============================== 图层管理 ============================== */

function findLayer(key) {
  for (const group of layerGroups.value) {
    for (const layer of group.layers) {
      if (layer.key === key) return layer
    }
  }
  return null
}

function createTdtProvider(layerCode) {
  return new Cesium.UrlTemplateImageryProvider({
    url: `https://t{s}.tianditu.gov.cn/DataServer?T=${layerCode}&x={x}&y={y}&l={z}&tk=${encodeURIComponent(TIANDITU_TK)}`,
    subdomains: ['0', '1', '2', '3'],
    maximumLevel: 18,
    credit: new Cesium.Credit('© 国家地理信息公共服务平台 天地图'),
  })
}

function activeBaseKey() {
  return BASE_LAYER_KEYS.find((key) => findLayer(key)?.on)
}

function commitImageryState() {
  if (!viewer) return
  const activeKey = activeBaseKey()
  for (const key of BASE_LAYER_KEYS) {
    const pair = baseImagery[key]
    if (!pair) continue
    const on = key === activeKey
    const alpha = key === 'satellite' ? Math.max(0, Math.min(1, (findLayer(key)?.opacity ?? 100) / 100)) : 1
    for (const imageryLayer of pair) {
      if (imageryLayer.show !== on) imageryLayer.show = on
      imageryLayer.alpha = alpha
    }
  }
}

function applyImageryAlpha() {
  const alpha = Math.max(0, Math.min(1, (findLayer('satellite')?.opacity ?? 100) / 100))
  for (const imageryLayer of baseImagery.satellite || []) imageryLayer.alpha = alpha
}

function applyImageryState(immediate = false) {
  if (!viewer) return
  if (imagerySwitchTimer) {
    clearTimeout(imagerySwitchTimer)
    imagerySwitchTimer = null
  }
  if (immediate) {
    commitImageryState()
    return
  }
  // 先隐藏被关闭的旧底图，停止它继续请求瓦片；短暂防抖后再启用新底图，
  // 连续切换时只加载最终选中的那一档，不会为中间态发起整屏瓦片请求。
  const activeKey = activeBaseKey()
  for (const key of BASE_LAYER_KEYS) {
    if (key === activeKey) continue
    for (const imageryLayer of baseImagery[key] || []) imageryLayer.show = false
  }
  imagerySwitchTimer = setTimeout(() => {
    imagerySwitchTimer = null
    commitImageryState()
  }, IMAGERY_SWITCH_DEBOUNCE)
}

async function setLayerOn(layer, on) {
  if (!layer) return

  if (BASE_LAYER_KEYS.includes(layer.key)) {
    if (on) {
      for (const key of BASE_LAYER_KEYS) {
        const other = findLayer(key)
        if (other && other.key !== layer.key) other.on = false
      }
      layer.on = true
    } else {
      layer.on = false
    }
    applyImageryState()
    return
  }

  if (MODEL_LAYER_KEYS.includes(layer.key)) {
    if (on) {
      if (!SCENE_TILESETS[layer.key]) {
        message.warning(`「${layer.name}」尚未配置 3D Tiles 地址，请在 src/mock/scene.js 的 SCENE_TILESETS 中填写`)
        return
      }
      const ok = await activateTileset(layer)
      layer.on = ok
    } else {
      const record = tilesetRecords.get(layer.key)
      if (record) record.tileset.show = false
      layer.on = false
    }
    return
  }

  layer.on = on
  const source = dataSources[layer.key]
  if (source) source.show = on
}

function toggleLayer(layer) {
  setLayerOn(layer, !layer.on)
}

function onOpacityChange(layer, value) {
  layer.opacity = value
  if (BASE_LAYER_KEYS.includes(layer.key)) {
    applyImageryAlpha()
    return
  }
  const record = tilesetRecords.get(layer.key)
  if (record) {
    record.shader.setUniform('u_alpha', Math.max(0, Math.min(1, value / 100)))
  }
}

function createTilesetShader(opacityPct) {
  return new Cesium.CustomShader({
    translucencyMode: Cesium.CustomShaderTranslucencyMode.TRANSLUCENT,
    uniforms: {
      u_alpha: { type: Cesium.UniformType.FLOAT, value: Math.max(0, Math.min(1, opacityPct / 100)) },
    },
    fragmentShaderText: 'void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) { material.alpha *= u_alpha; }',
  })
}

async function activateTileset(layer) {
  const existing = tilesetRecords.get(layer.key)
  if (existing) {
    existing.tileset.show = true
    return true
  }
  const pending = tilesetTasks.get(layer.key)
  if (pending) {
    const tileset = await pending
    if (tileset) tileset.show = true
    return Boolean(tileset)
  }

  const url = SCENE_TILESETS[layer.key]
  if (!url) return false
  const msgKey = `tileset-${layer.key}`
  message.loading({ content: `正在加载「${layer.name}」…`, key: msgKey, duration: 0 })

  const task = Cesium.Cesium3DTileset.fromUrl(url, { maximumScreenSpaceError: 16 })
  tilesetTasks.set(layer.key, task)
  try {
    const tileset = await task
    tilesetTasks.delete(layer.key)
    if (!viewer || viewer.isDestroyed()) {
      tileset.destroy()
      return false
    }
    const shader = createTilesetShader(layer.opacity ?? 100)
    tileset.customShader = shader
    viewer.scene.primitives.add(tileset)
    tileset.show = true
    tilesetRecords.set(layer.key, { tileset, shader, layer })
    message.destroy(msgKey)
    message.success({ content: `「${layer.name}」已加载`, key: msgKey, duration: 2 })
    try {
      await viewer.zoomTo(tileset)
    } catch {
      // 保持当前视角
    }
    return true
  } catch (error) {
    tilesetTasks.delete(layer.key)
    message.destroy(msgKey)
    message.error({
      content: `「${layer.name}」加载失败：${error?.message || error}`,
      key: msgKey,
      duration: 4,
    })
    return false
  }
}

/* ============================== 三维要素构建 ============================== */

function createLabelOptions(text, fillColor, options = {}) {
  return {
    text,
    font: '11px "Fira Sans", system-ui, sans-serif',
    fillColor,
    outlineColor: Cesium.Color.BLACK.withAlpha(0.8),
    outlineWidth: 2,
    showBackground: true,
    backgroundColor: Cesium.Color.fromCssColorString('#0A0F1C').withAlpha(0.62),
    pixelOffset: new Cesium.Cartesian2(0, -10),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    ...options,
  }
}

function createPointOptions(pixelSize, color) {
  return {
    pixelSize,
    color,
    outlineColor: Cesium.Color.fromCssColorString('#0A0F1C').withAlpha(0.9),
    outlineWidth: 1,
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
  }
}

function buildNoFlyZones(source) {
  const red = Cesium.Color.fromCssColorString('#EF4444')
  const labelColor = Cesium.Color.fromCssColorString('#FCA5A5')
  for (const zone of getNoFlyZones()) {
    source.entities.add({
      name: zone.name,
      position: Cesium.Cartesian3.fromDegrees(zone.center[0], zone.center[1], 0),
      ellipse: {
        semiMajorAxis: zone.radius,
        semiMinorAxis: zone.radius,
        height: 0,
        extrudedHeight: zone.height,
        material: red.withAlpha(0.28),
        outline: true,
        outlineColor: red.withAlpha(0.95),
        outlineWidth: 2,
      },
    })
    source.entities.add({
      name: zone.name,
      position: Cesium.Cartesian3.fromDegrees(zone.center[0], zone.center[1], zone.height + 40),
      label: createLabelOptions(`${zone.name} · ${zone.height}m`, labelColor),
    })
  }
}

function buildHeightLimitZones(source) {
  const amber = Cesium.Color.fromCssColorString('#F59E0B')
  const labelColor = Cesium.Color.fromCssColorString('#FCD34D')
  for (const zone of getHeightLimitZones()) {
    const [west, south, east, north] = zone.bounds
    const hierarchy = new Cesium.PolygonHierarchy(
      Cesium.Cartesian3.fromDegreesArray([west, south, east, south, east, north, west, north])
    )
    source.entities.add({
      name: zone.name,
      polygon: {
        hierarchy,
        height: 0,
        extrudedHeight: zone.limit,
        material: amber.withAlpha(0.14),
        outline: true,
        outlineColor: amber.withAlpha(0.88),
        outlineWidth: 1,
      },
    })
    source.entities.add({
      name: zone.name,
      position: Cesium.Cartesian3.fromDegrees((west + east) / 2, (south + north) / 2, zone.limit + 40),
      label: createLabelOptions(`${zone.name} · ${zone.limit}m`, labelColor),
    })
  }
}

function buildTempZones(source) {
  const orange = Cesium.Color.fromCssColorString('#FB923C')
  const labelColor = Cesium.Color.fromCssColorString('#FDBA74')
  for (const zone of getTempZones()) {
    source.entities.add({
      name: zone.name,
      position: Cesium.Cartesian3.fromDegrees(zone.center[0], zone.center[1], 0),
      ellipse: {
        semiMajorAxis: zone.radius,
        semiMinorAxis: zone.radius,
        height: 0,
        extrudedHeight: zone.height,
        material: orange.withAlpha(0.24),
        outline: true,
        outlineColor: orange.withAlpha(0.95),
        outlineWidth: 2,
      },
    })
    source.entities.add({
      name: zone.name,
      position: Cesium.Cartesian3.fromDegrees(zone.center[0], zone.center[1], zone.height + 40),
      label: createLabelOptions(`${zone.name} · ${zone.window}`, labelColor),
    })
  }
}

function buildPois(source) {
  for (const poi of getPois()) {
    const type = POI_TYPES[poi.type]
    const color = Cesium.Color.fromCssColorString(type.color)
    const entity = {
      name: poi.name,
      position: Cesium.Cartesian3.fromDegrees(poi.lng, poi.lat, 20),
      point: createPointOptions(poi.showLabel ? 7 : 5, color),
    }
    if (poi.showLabel) {
      entity.label = createLabelOptions(poi.name, Cesium.Color.WHITE.withAlpha(0.95), {
        pixelOffset: new Cesium.Cartesian2(0, -14),
        font: '11px "Fira Sans", system-ui, sans-serif',
      })
    }
    source.entities.add(entity)
  }
}

function computeAdsbPosition(target, time) {
  const seconds = Math.max(0, Cesium.JulianDate.secondsDifference(time, adsbStart))
  const rad = (target.heading * Math.PI) / 180
  const distance = target.speed * seconds
  const deltaLat = (distance * Math.cos(rad)) / 111320
  const deltaLng = (distance * Math.sin(rad)) / (111320 * Math.cos((target.lat * Math.PI) / 180))
  return Cesium.Cartesian3.fromDegrees(target.lng + deltaLng, target.lat + deltaLat, target.alt)
}

function buildAdsb(source) {
  for (const target of getAdsbTargets()) {
    const type = ADSB_TYPES[target.type]
    const color = Cesium.Color.fromCssColorString(type.color)
    const entity = {
      id: `adsb-${target.id}`,
      name: target.callsign,
      position: new Cesium.CallbackProperty((time) => computeAdsbPosition(target, time), false),
      point: createPointOptions(type.pixelSize, color),
    }
    if (target.showLabel) {
      entity.label = createLabelOptions(target.callsign, color, {
        font: '10px "Fira Code", monospace',
        pixelOffset: new Cesium.Cartesian2(8, -8),
        showBackground: false,
      })
    }
    source.entities.add(entity)
  }
}

function buildWeather(source) {
  const windColor = Cesium.Color.fromCssColorString('#7DD3FC').withAlpha(0.9)
  const windLabelColor = Cesium.Color.fromCssColorString('#BAE6FD')
  const windAlt = 380
  for (const point of getWeatherField()) {
    const downwind = ((point.fromDir + 180) * Math.PI) / 180
    const length = 150 + point.speed * 28
    const deltaNorth = length * Math.cos(downwind)
    const deltaEast = length * Math.sin(downwind)
    const latRad = (point.lat * Math.PI) / 180
    const lngScale = 111320 * Math.cos(latRad)
    const endLat = point.lat + deltaNorth / 111320
    const endLng = point.lng + deltaEast / lngScale
    const start = Cesium.Cartesian3.fromDegrees(point.lng, point.lat, windAlt)
    const end = Cesium.Cartesian3.fromDegrees(endLng, endLat, windAlt)
    const wingPoint = (angleOffset) => {
      const angle = downwind + Math.PI + angleOffset
      const back = 65
      const north = deltaNorth + back * Math.cos(angle)
      const east = deltaEast + back * Math.sin(angle)
      return Cesium.Cartesian3.fromDegrees(point.lng + east / lngScale, point.lat + north / 111320, windAlt)
    }
    source.entities.add({
      polyline: { positions: [start, end], width: 2, material: windColor, arcType: Cesium.ArcType.NONE },
    })
    source.entities.add({
      polyline: { positions: [wingPoint(0.5), end, wingPoint(-0.5)], width: 2, material: windColor, arcType: Cesium.ArcType.NONE },
    })
    source.entities.add({
      position: end,
      label: createLabelOptions(`${point.speed} m/s ${point.dirLabel}`, windLabelColor, {
        font: '10px "Fira Code", monospace',
        pixelOffset: new Cesium.Cartesian2(0, -8),
        showBackground: false,
      }),
    })
  }
}

function createDataSources() {
  const builders = {
    nofly: buildNoFlyZones,
    heightlimit: buildHeightLimitZones,
    temp: buildTempZones,
    poi: buildPois,
    adsb: buildAdsb,
    weather: buildWeather,
  }
  for (const [key, builder] of Object.entries(builders)) {
    const source = new Cesium.CustomDataSource(`scene-${key}`)
    builder(source)
    viewer.dataSources.add(source)
    dataSources[key] = source
    source.show = Boolean(findLayer(key)?.on)
  }
}

/* ============================== 相机与视角控制 ============================== */

function updateReadouts() {
  if (!viewer) return
  const camera = viewer.camera
  const carto = camera.positionCartographic
  const lon = Cesium.Math.toDegrees(carto.longitude)
  const lat = Cesium.Math.toDegrees(carto.latitude)
  viewState.lonText = `${Math.abs(lon).toFixed(4)}°${lon >= 0 ? 'E' : 'W'}`
  viewState.latText = `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'}`
  viewState.altText = formatAltitude(carto.height)
  viewState.heading = Math.round(((Cesium.Math.toDegrees(camera.heading) % 360) + 360) % 360)
  viewState.pitch = Math.round(Cesium.Math.toDegrees(camera.pitch))

  const fovy = camera.frustum?.fovy || Math.PI / 3
  const canvasHeight = viewer.scene.canvas.clientHeight || 1
  const metersPerPixel = (2 * Math.max(carto.height, 1) * Math.tan(fovy / 2)) / canvasHeight
  viewState.scaleText = formatScale(niceDistance(metersPerPixel * 50))

  const elapsed = Cesium.JulianDate.secondsDifference(viewer.clock.currentTime, clockStart)
  const pct = Math.min(100, Math.max(0, (elapsed / totalPlaybackSeconds) * 100))
  progressPercent.value = Math.round(pct * 100) / 100
  currentTimeLabel.value = formatClockTime(Cesium.JulianDate.toDate(viewer.clock.currentTime))
}

function handlePostRender() {
  const now = performance.now()
  const delta = now - lastFrameStamp
  lastFrameStamp = now
  if (delta > 0 && delta < 500) frameMs = frameMs * 0.9 + delta * 0.1

  fpsFrames += 1
  if (now - fpsWindowStart >= 500) {
    const fps = Math.round((fpsFrames * 1000) / (now - fpsWindowStart))
    fpsFrames = 0
    fpsWindowStart = now
    viewState.fps = fps
    viewState.frameMs = Math.round(frameMs * 10) / 10
  }

  if (now - lastUiUpdate < 100) return
  lastUiUpdate = now
  updateReadouts()
}

function flyToCamera(lng, lat, height, headingDeg, pitchDeg, duration = 1.2) {
  if (!viewer) return
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lng, lat, height),
    orientation: {
      heading: Cesium.Math.toRadians(headingDeg),
      pitch: Cesium.Math.toRadians(pitchDeg),
      roll: 0,
    },
    duration,
  })
}

function applyPreset(index) {
  if (!viewer) return
  const preset = viewPresets[index]
  if (!preset) return

  if (preset.key === 'roam') {
    if (roaming.value) {
      stopRoam()
      activePreset.value = -1
    } else {
      activePreset.value = index
      startRoam()
    }
    return
  }

  stopRoam()
  activePreset.value = index
  if (preset.key === 'top') {
    flyToCamera(SCENE_FOCUS[0], SCENE_FOCUS[1], Math.max(altitudeToHeight(altitude.value), 2500), 0, -89.999)
  } else if (preset.key === 'eye') {
    flyToCamera(SCENE_CENTER[0] - 0.008, 22.538, 360, 42, -10)
  } else if (preset.key === 'north') {
    flyToCamera(SCENE_CENTER[0], SCENE_CENTER[1], altitudeToHeight(altitude.value), 0, -45)
  }
}

function toggleRoam() {
  if (roaming.value) {
    stopRoam()
    activePreset.value = -1
  } else {
    activePreset.value = 2
    startRoam()
  }
}

function startRoam() {
  if (!viewer || roaming.value) return
  roamHeading = viewer.camera.heading
  roamFrame = Cesium.Transforms.eastNorthUpToFixedFrame(
    Cesium.Cartesian3.fromDegrees(SCENE_FOCUS[0], SCENE_FOCUS[1], 0)
  )
  lastRoamStamp = performance.now()
  roaming.value = true
  viewer.camera.lookAtTransform(
    roamFrame,
    new Cesium.HeadingPitchRange(roamHeading, Cesium.Math.toRadians(-32), 1900)
  )
  removeRoamPreRender = viewer.scene.preRender.addEventListener(roamTick)
}

function roamTick() {
  if (!roaming.value || !viewer) return
  const now = performance.now()
  const delta = Math.min(0.05, Math.max(0, (now - lastRoamStamp) / 1000))
  lastRoamStamp = now
  roamHeading = (roamHeading + delta * 0.22) % (Math.PI * 2)
  viewer.camera.lookAtTransform(
    roamFrame,
    new Cesium.HeadingPitchRange(roamHeading, Cesium.Math.toRadians(-32), 1900)
  )
}

function stopRoam() {
  if (removeRoamPreRender) {
    removeRoamPreRender()
    removeRoamPreRender = null
  }
  if (roaming.value && viewer) {
    roaming.value = false
    viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
  }
}

watch(altitude, (value) => {
  if (!viewer) return
  if (roaming.value) {
    stopRoam()
    activePreset.value = -1
  }
  const carto = viewer.camera.positionCartographic
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromRadians(carto.longitude, carto.latitude, altitudeToHeight(value)),
    orientation: { heading: viewer.camera.heading, pitch: viewer.camera.pitch, roll: 0 },
  })
})

/* ============================== 时间轴回放 ============================== */

function handleClockTick(clock) {
  if (playing.value && Cesium.JulianDate.greaterThanOrEquals(clock.currentTime, clockStop)) {
    clock.currentTime = clockStop.clone()
    clock.shouldAnimate = false
    playing.value = false
  }
}

function togglePlay() {
  if (!viewer) return
  const clock = viewer.clock
  if (playing.value) {
    clock.shouldAnimate = false
    playing.value = false
    return
  }
  if (Cesium.JulianDate.greaterThanOrEquals(clock.currentTime, clockStop)) {
    clock.currentTime = clockStart.clone()
  }
  clock.shouldAnimate = true
  playing.value = true
}

function setRate(rate) {
  activeRate.value = rate
  if (viewer) viewer.clock.multiplier = RATE_MULTIPLIER[rate] ?? 1
}

function onScrub(rawValue) {
  if (!viewer) return
  const pct = Math.min(100, Math.max(0, Number(rawValue)))
  if (playing.value) {
    viewer.clock.shouldAnimate = false
    playing.value = false
  }
  viewer.clock.currentTime = Cesium.JulianDate.addSeconds(
    clockStart,
    (pct / 100) * totalPlaybackSeconds,
    new Cesium.JulianDate()
  )
  progressPercent.value = pct
  updateReadouts()
}

/* ============================== 工具条与测量 ============================== */

function applyCursor() {
  if (!viewer) return
  viewer.canvas.style.cursor = TOOL_CURSORS[activeTool.value] || 'default'
}

function syncControllerMode() {
  if (!viewer) return
  const customDrag = activeTool.value === 'zoom' || activeTool.value === 'rotate'
  // 缩放/旋转工具用左键拖动自定义手势，需关闭 Cesium 默认的左键旋转，避免两套手势打架
  viewer.scene.screenSpaceCameraController.enableRotate = !customDrag
}

function setActiveTool(key) {
  clearMeasure()
  endToolDrag()
  activeTool.value = key
  applyCursor()
  syncControllerMode()
  if (key === 'zoom') message.info({ content: '缩放：按住左键上下拖动（向上放大），滚轮缩放始终可用', key: 'tool-hint', duration: 2.5 })
  else if (key === 'rotate') message.info({ content: '旋转：按住左键左右拖动可调整航向', key: 'tool-hint', duration: 2.5 })
}

function beginToolDrag(position) {
  if (!viewer) return
  const tool = activeTool.value
  if (tool !== 'zoom' && tool !== 'rotate') return
  const camera = viewer.camera
  const carto = camera.positionCartographic
  toolDrag = {
    tool,
    startX: position.x,
    startY: position.y,
    lon: carto.longitude,
    lat: carto.latitude,
    height: carto.height,
    heading: camera.heading,
    pitch: camera.pitch,
  }
}

function moveToolDrag(endPosition) {
  if (!toolDrag || !viewer) return
  const camera = viewer.camera
  if (toolDrag.tool === 'zoom') {
    // 向上拖动放大（高度按指数衰减），向下拖动缩小
    const dy = endPosition.y - toolDrag.startY
    const height = Math.min(
      MAX_ZOOM_DISTANCE,
      Math.max(MIN_ZOOM_DISTANCE, toolDrag.height * Math.exp(dy * 0.006))
    )
    camera.setView({
      destination: Cesium.Cartesian3.fromRadians(toolDrag.lon, toolDrag.lat, height),
      orientation: { heading: toolDrag.heading, pitch: toolDrag.pitch, roll: 0 },
    })
    return
  }
  const dx = endPosition.x - toolDrag.startX
  camera.setView({
    destination: Cesium.Cartesian3.fromRadians(toolDrag.lon, toolDrag.lat, toolDrag.height),
    orientation: { heading: toolDrag.heading + dx * 0.006, pitch: toolDrag.pitch, roll: 0 },
  })
}

function endToolDrag() {
  toolDrag = null
}

function onToolClick(tool) {
  if (tool.key === 'camera') {
    captureScreenshot()
    return
  }
  if (tool.key === 'fullscreen') {
    toggleFullscreen()
    return
  }
  if (activeTool.value === tool.key) {
    if (MEASURE_TOOLS.includes(tool.key)) setActiveTool('pan')
    return
  }
  setActiveTool(tool.key)
}

function clearMeasure() {
  if (viewer) {
    for (const entity of measureState.markers) viewer.entities.remove(entity)
    if (measureState.shapeEntity) viewer.entities.remove(measureState.shapeEntity)
    if (measureState.labelEntity) viewer.entities.remove(measureState.labelEntity)
  }
  measureState.points = []
  measureState.markers = []
  measureState.shapeEntity = null
  measureState.labelEntity = null
  measureState.segmentTotal = 0
}

function addMeasureMarker(position, color) {
  if (!viewer) return
  const entity = viewer.entities.add({
    position,
    point: createPointOptions(7, color),
  })
  measureState.markers.push(entity)
}

function setMeasureLabel(text, position, color) {
  if (!viewer) return
  if (!measureState.labelEntity) {
    measureState.labelEntity = viewer.entities.add({
      position,
      label: createLabelOptions(text, color, {
        font: '12px "Fira Code", monospace',
        pixelOffset: new Cesium.Cartesian2(0, -18),
      }),
    })
    return
  }
  measureState.labelEntity.position = position
  measureState.labelEntity.label.text = text
}

function pickGround(windowPosition) {
  if (!viewer) return null
  return viewer.camera.pickEllipsoid(windowPosition, viewer.scene.globe.ellipsoid) || null
}

function handleSceneClick(windowPosition) {
  if (!viewer) return
  const tool = activeTool.value
  if (tool === 'ruler') measureRuler(windowPosition)
  else if (tool === 'area') measureArea(windowPosition)
  else if (tool === 'sight') measureSight(windowPosition)
}

function measureRuler(windowPosition) {
  const point = pickGround(windowPosition)
  if (!point) return
  const color = Cesium.Color.fromCssColorString('#FACC15')
  const previous = measureState.points[measureState.points.length - 1]
  if (previous) {
    const geodesic = new Cesium.EllipsoidGeodesic(
      Cesium.Cartographic.fromCartesian(previous),
      Cesium.Cartographic.fromCartesian(point),
      Cesium.Ellipsoid.WGS84
    )
    measureState.segmentTotal += geodesic.surfaceDistance
  }
  measureState.points.push(point)
  addMeasureMarker(point, color)

  if (measureState.points.length >= 2) {
    if (!measureState.shapeEntity) {
      measureState.shapeEntity = viewer.entities.add({
        polyline: {
          positions: measureState.points.slice(),
          width: 2,
          material: color,
          clampToGround: true,
        },
      })
    } else {
      measureState.shapeEntity.polyline.positions = measureState.points.slice()
    }
    setMeasureLabel(`总长 ${formatDistance(measureState.segmentTotal)}`, point, color)
  }
}

function measureArea(windowPosition) {
  const point = pickGround(windowPosition)
  if (!point) return
  const color = Cesium.Color.fromCssColorString('#38BDF8')
  measureState.points.push(point)
  addMeasureMarker(point, color)
  if (measureState.points.length < 3) return

  const positions = measureState.points.slice()
  if (!measureState.shapeEntity) {
    measureState.shapeEntity = viewer.entities.add({
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(positions),
        material: color.withAlpha(0.2),
        outline: true,
        outlineColor: color.withAlpha(0.9),
        outlineWidth: 1,
        height: 0,
      },
    })
  } else {
    measureState.shapeEntity.polygon.hierarchy = new Cesium.PolygonHierarchy(positions)
  }

  const coords = positions.map((position) => {
    const carto = Cesium.Cartographic.fromCartesian(position)
    return [Cesium.Math.toDegrees(carto.longitude), Cesium.Math.toDegrees(carto.latitude)]
  })
  const centerLng = coords.reduce((sum, item) => sum + item[0], 0) / coords.length
  const centerLat = coords.reduce((sum, item) => sum + item[1], 0) / coords.length
  setMeasureLabel(
    `面积 ${formatArea(sphericalRingArea(coords))}`,
    Cesium.Cartesian3.fromDegrees(centerLng, centerLat, 20),
    color
  )
}

function measureSight(windowPosition) {
  const point = pickGround(windowPosition)
  if (!point) return
  if (measureState.points.length >= 2) clearMeasure()
  const color = Cesium.Color.fromCssColorString('#F472B6')
  measureState.points.push(point)
  addMeasureMarker(point, color)
  if (measureState.points.length < 2) return

  const [start, end] = measureState.points
  const cartoA = Cesium.Cartographic.fromCartesian(start)
  const cartoB = Cesium.Cartographic.fromCartesian(end)
  const geodesic = new Cesium.EllipsoidGeodesic(cartoA, cartoB, Cesium.Ellipsoid.WGS84)
  const height = 140
  const pa = Cesium.Cartesian3.fromRadians(cartoA.longitude, cartoA.latitude, height)
  const pb = Cesium.Cartesian3.fromRadians(cartoB.longitude, cartoB.latitude, height)
  measureState.shapeEntity = viewer.entities.add({
    polyline: { positions: [pa, pb], width: 2, material: color, arcType: Cesium.ArcType.NONE },
  })
  const mid = geodesic.interpolateUsingFraction(0.5)
  setMeasureLabel(
    `通视 · ${formatDistance(geodesic.surfaceDistance)}`,
    Cesium.Cartesian3.fromRadians(mid.longitude, mid.latitude, height + 30),
    color
  )
}

function captureScreenshot() {
  if (!viewer) return
  try {
    viewer.render()
    const dataUrl = viewer.canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `三维场景-${Date.now()}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    message.success('截图已保存')
  } catch (error) {
    message.error(`截图失败：${error?.message || error}`)
  }
}

function toggleFullscreen() {
  const element = rootEl.value
  if (!element) return
  if (document.fullscreenElement) {
    document.exitFullscreen?.()
  } else {
    element.requestFullscreen?.()
  }
}

/* ============================== 初始化与销毁 ============================== */

async function loadTerrainIfConfigured() {
  if (!TERRAIN_URL || !viewer) return
  try {
    const provider = await Cesium.CesiumTerrainProvider.fromUrl(TERRAIN_URL, { requestVertexNormals: true })
    if (viewer && !viewer.isDestroyed()) viewer.terrainProvider = provider
  } catch (error) {
    message.error(`地形服务加载失败：${error?.message || error}`)
  }
}

function setupViewer() {
  // 全局限制瓦片请求并发（默认 50 / 单域名 18），避免切底图瞬间发出整屏请求
  Cesium.RequestScheduler.throttleRequests = true
  Cesium.RequestScheduler.maximumRequests = TILE_MAX_REQUESTS
  Cesium.RequestScheduler.maximumRequestsPerServer = TILE_MAX_REQUESTS_PER_SERVER

  viewer = new Cesium.Viewer(cesiumEl.value, {
    baseLayer: false,
    baseLayerPicker: false,
    animation: false,
    timeline: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    contextOptions: {
      webgl: { preserveDrawingBuffer: true },
    },
  })

  // 回放时钟
  clockStart = Cesium.JulianDate.fromDate(new Date(...PLAYBACK_WINDOW.start))
  clockStop = Cesium.JulianDate.fromDate(new Date(...PLAYBACK_WINDOW.end))
  totalPlaybackSeconds = Math.max(1, Cesium.JulianDate.secondsDifference(clockStop, clockStart))
  adsbStart = clockStart.clone()
  const clock = viewer.clock
  clock.startTime = clockStart.clone()
  clock.stopTime = clockStop.clone()
  clock.currentTime = clockStart.clone()
  clock.clockRange = Cesium.ClockRange.CLAMPED
  clock.clockStep = Cesium.ClockStep.SYSTEM_CLOCK_MULTIPLIER
  clock.multiplier = RATE_MULTIPLIER[activeRate.value] ?? 1
  clock.shouldAnimate = false
  removeClockTick = clock.onTick.addEventListener(handleClockTick)

  // 场景基础配置
  const controller = viewer.scene.screenSpaceCameraController
  controller.minimumZoomDistance = MIN_ZOOM_DISTANCE
  controller.maximumZoomDistance = MAX_ZOOM_DISTANCE
  viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0A0F1C')
  viewer.scene.globe.tileCacheSize = 200

  // 天地图底图（合规影像源：影像 / 地形晕渲 / 矢量 + 对应注记）
  for (const key of BASE_LAYER_KEYS) {
    const [baseCode, labelCode] = BASE_LAYERS[key]
    baseImagery[key] = [
      viewer.imageryLayers.addImageryProvider(createTdtProvider(baseCode)),
      viewer.imageryLayers.addImageryProvider(createTdtProvider(labelCode)),
    ]
  }
  applyImageryState(true)

  // 初始相机：正北朝向、俯角 45°、高度 2.4km（与左下角读数基准一致）
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(SCENE_CENTER[0], SCENE_CENTER[1], altitudeToHeight(altitude.value)),
    orientation: {
      heading: 0,
      pitch: Cesium.Math.toRadians(-45),
      roll: 0,
    },
  })

  // 静态数据图层
  createDataSources()

  // 测量与点击交互
  measureHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  measureHandler.setInputAction((movement) => handleSceneClick(movement.position), Cesium.ScreenSpaceEventType.LEFT_CLICK)
  measureHandler.setInputAction(() => {
    if (MEASURE_TOOLS.includes(activeTool.value)) clearMeasure()
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK)
  measureHandler.setInputAction((movement) => beginToolDrag(movement.position), Cesium.ScreenSpaceEventType.LEFT_DOWN)
  measureHandler.setInputAction((movement) => moveToolDrag(movement.endPosition), Cesium.ScreenSpaceEventType.MOUSE_MOVE)
  measureHandler.setInputAction(() => endToolDrag(), Cesium.ScreenSpaceEventType.LEFT_UP)

  // 帧循环：读数、帧率、时间轴进度
  fpsWindowStart = performance.now()
  lastFrameStamp = performance.now()
  removePostRender = viewer.scene.postRender.addEventListener(handlePostRender)

  // 鼠标按下时解除漫游锁定，避免相机被 lookAtTransform 固定
  canvasPointerDown = () => {
    if (roaming.value) {
      stopRoam()
      activePreset.value = -1
    }
  }
  viewer.scene.canvas.addEventListener('pointerdown', canvasPointerDown)

  applyCursor()
  syncControllerMode()
  updateReadouts()
  loadTerrainIfConfigured()
}

function teardown() {
  if (imagerySwitchTimer) {
    clearTimeout(imagerySwitchTimer)
    imagerySwitchTimer = null
  }
  stopRoam()
  if (removeRoamPreRender) {
    removeRoamPreRender()
    removeRoamPreRender = null
  }
  if (removeClockTick) {
    removeClockTick()
    removeClockTick = null
  }
  if (removePostRender) {
    removePostRender()
    removePostRender = null
  }
  if (measureHandler) {
    measureHandler.destroy()
    measureHandler = null
  }
  if (viewer) {
    if (canvasPointerDown) viewer.scene.canvas.removeEventListener('pointerdown', canvasPointerDown)
    canvasPointerDown = null
    tilesetRecords.clear()
    tilesetTasks.clear()
    for (const key of Object.keys(dataSources)) delete dataSources[key]
    for (const key of Object.keys(baseImagery)) delete baseImagery[key]
    try {
      viewer.destroy()
    } catch {
      // 忽略销毁期异常
    }
    viewer = null
  }
  measureState.points = []
  measureState.markers = []
  measureState.shapeEntity = null
  measureState.labelEntity = null
}

onMounted(() => {
  if (cesiumEl.value) setupViewer()
})

onBeforeUnmount(() => {
  teardown()
})
</script>

<template>
  <div ref="rootEl" class="module-root">
    <div ref="cesiumEl" class="cesium-stage"></div>
    <AppTopBar :online="128" :alerts="3" />

    <!-- 左侧：图层管理 -->
    <aside class="panel panel-layers">
      <div class="panel-head">
        <AppIcon name="layers" class="icon" />
        <span class="title">图层管理</span>
        <span class="badge">{{ enabledCount }} / {{ totalCount }}</span>
        <AppIcon name="close" class="head-close" :size="14" />
      </div>
      <div class="panel-body">
        <div v-for="group in layerGroups" :key="group.title" class="layer-group">
          <div class="layer-group-title">
            {{ group.title }} <span class="group-count">{{ group.count }}</span>
          </div>
          <template v-for="layer in group.layers" :key="layer.key">
            <div class="layer-item" :class="{ on: layer.on }" @click="toggleLayer(layer)">
              <div class="layer-icon"><AppIcon :name="layer.icon" :size="15" /></div>
              <div class="layer-info">
                <div class="layer-name">{{ layer.name }}</div>
                <div class="layer-meta">{{ layer.meta }}</div>
              </div>
              <span class="layer-switch" @click.stop>
                <ASwitch
                  :checked="layer.on"
                  size="small"
                  @update:checked="setLayerOn(layer, $event)"
                />
              </span>
            </div>
            <div v-if="layer.hasOpacity && layer.on" class="opacity-row">
              <span>透明度</span>
              <ASlider
                v-model:value="layer.opacity"
                :tooltip="{ placement: 'top' }"
                class="opacity-slider"
                @change="(value) => onOpacityChange(layer, value)"
              />
              <span class="opacity-val">{{ layer.opacity }}</span>
            </div>
          </template>
        </div>
      </div>
    </aside>

    <!-- 右侧：视角控制 -->
    <aside class="panel panel-view">
      <div class="panel-head">
        <AppIcon name="globe" class="icon" />
        <span class="title">视角控制</span>
        <AppIcon name="expand" class="head-close" :size="14" />
      </div>
      <div class="view-presets">
        <div
          v-for="(p, i) in viewPresets" :key="p.en"
          class="view-preset" :class="{ active: activePreset === i }"
          @click="applyPreset(i)"
        >
          <AppIcon :name="p.icon" :size="22" />
          <div class="vp-name">{{ p.name }}</div>
          <div class="vp-en">{{ p.en }}</div>
        </div>
      </div>

      <div class="compass">
        <span class="dir-n">N</span><span class="dir-s">S</span>
        <span class="dir-e">E</span><span class="dir-w">W</span>
        <div class="needle" :style="{ transform: `translate(-50%, -100%) rotate(${-viewState.heading}deg)` }"></div>
        <div class="center-dot"></div>
      </div>
      <div class="heading-val">航向 <b>{{ viewState.heading }}°</b> · 俯仰 <b>{{ viewState.pitch }}°</b></div>

      <div class="altitude-control">
        <div class="ac-label"><span>视图高度</span><span class="ac-val">{{ altitudeLabel }}</span></div>
        <ASlider v-model:value="altitude" :tooltip="{ formatter: v => v + '%' }" />
        <div class="alt-ticks"><span>5m</span><span>1km</span><span>10km</span><span>100km</span></div>
      </div>

      <div class="view-action">
        <AButton type="primary" block @click="toggleRoam">
          <AppIcon name="trajectory" :size="14" /> {{ roaming ? '停止漫游' : '漫游飞行' }}
        </AButton>
      </div>
    </aside>

    <!-- 左下：坐标与比例尺 -->
    <div class="panel panel-coords">
      <div class="coord-block"><span class="cl">经度 LNG</span><span class="cv">{{ viewState.lonText }}</span></div>
      <div class="coord-sep"></div>
      <div class="coord-block"><span class="cl">纬度 LAT</span><span class="cv">{{ viewState.latText }}</span></div>
      <div class="coord-sep"></div>
      <div class="coord-block"><span class="cl">高程 ALT</span><span class="cv">{{ viewState.altText }}</span></div>
      <div class="coord-sep"></div>
      <div class="scale-bar"><div class="bar"></div><span>{{ viewState.scaleText }}</span></div>
    </div>

    <!-- 右下：工具栏 -->
    <div class="panel panel-tools">
      <template v-for="(t, i) in tools" :key="t.key">
        <div v-if="i === 3 || i === 6" class="tool-sep"></div>
        <ATooltip :title="t.title" placement="left">
          <AButton
            class="tool-btn" :class="{ 'tool-active': activeTool === t.key }"
            @click="onToolClick(t)"
          ><AppIcon :name="t.icon" :size="15" /></AButton>
        </ATooltip>
      </template>
    </div>

    <!-- 底部：时间轴 -->
    <footer class="bottombar">
      <div class="timeline-wrap">
        <div class="timeline-head">
          <div class="tl-left">
            <button
              class="play-btn" type="button"
              :aria-label="playing ? '暂停回放' : '开始回放'"
              @click="togglePlay"
            ><AppIcon :name="playing ? 'pause' : 'play'" :size="13" /></button>
            <div>
              <div class="tl-title">时间轴 · 历史回放</div>
              <div class="tl-time mono">{{ PLAYBACK_WINDOW.startText.slice(0, 10) }} {{ currentTimeLabel }} → {{ PLAYBACK_WINDOW.endText.slice(11) }}</div>
            </div>
          </div>
          <div class="tl-right">
            <span class="muted" style="font-size: 11px">倍速</span>
            <AButton
              v-for="r in playbackRates" :key="r" size="small"
              :class="[r === activeRate ? 'rate-active' : 'rate-btn']"
              @click="setRate(r)"
            >{{ r }}</AButton>
          </div>
        </div>
        <div class="timeline-track">
          <div class="timeline-ruler">
            <div v-for="t in timelineTicks" :key="t" class="tick">{{ t }}</div>
          </div>
          <div class="timeline-progress" :style="{ width: progressPercent + '%' }"></div>
          <div v-for="(e, i) in events" :key="i" class="timeline-event" :class="e.type" :style="{ left: e.left }"></div>
          <input
            class="timeline-range" type="range" min="0" max="100" step="0.1"
            :value="progressPercent" aria-label="回放进度"
            @input="onScrub($event.target.value)"
          />
        </div>
        <div class="timeline-legend">
          <span><i style="background:var(--danger)"></i>告警</span>
          <span><i style="background:var(--warning)"></i>预警</span>
          <span><i style="background:var(--info)"></i>事件</span>
          <span style="margin-left:auto" class="mono">帧率 {{ viewState.fps || '--' }} fps · 渲染 {{ viewState.frameMs || '--' }} ms</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.cesium-stage {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background: #060a14;
}
.cesium-stage :deep(.cesium-viewer),
.cesium-stage :deep(.cesium-widget),
.cesium-stage :deep(.cesium-widget canvas) {
  width: 100%;
  height: 100%;
}
.cesium-stage :deep(.cesium-widget-credits) {
  bottom: 102px;
  left: 50%;
  right: auto;
  transform: translateX(-50%);
  font-family: var(--font-ui);
  font-size: 10px;
  color: var(--fg-muted);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}
.cesium-stage :deep(.cesium-credit-textContainer) {
  font-size: 10px;
}

.panel-layers { left: 16px; top: 72px; width: 300px; max-height: calc(100vh - 272px); }
.panel-view { right: 16px; top: 72px; width: 240px; padding-bottom: 8px; }
.head-close { color: var(--fg-muted); cursor: pointer; }
.layer-group { margin-bottom: 6px; }
.layer-group-title {
  font-size: 10px; text-transform: uppercase; letter-spacing: 1.2px;
  color: var(--fg-subtle); font-weight: 600;
  padding: 8px 10px 4px; display: flex; align-items: center; gap: 6px;
}
.layer-group-title::after { content: ''; flex: 1; height: 1px; background: var(--border); }
.group-count { font-family: var(--font-mono); font-size: 10px; }
.layer-item {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px; border-radius: var(--radius-md); cursor: pointer;
  transition: background 150ms ease-out;
}
.layer-item:hover { background: var(--bg-hover); }
.layer-icon {
  width: 26px; height: 26px; border-radius: var(--radius-sm);
  background: var(--bg-hover); display: flex; align-items: center; justify-content: center;
  color: var(--fg-subtle); flex-shrink: 0;
}
.layer-item.on .layer-icon { background: rgba(34,211,238,0.12); color: var(--accent); }
.layer-switch { display: inline-flex; flex-shrink: 0; }
.layer-info { flex: 1; min-width: 0; }
.layer-name { font-size: 12px; }
.layer-meta { font-family: var(--font-mono); font-size: 10px; color: var(--fg-muted); margin-top: 1px; }
.opacity-row {
  display: flex; align-items: center; gap: 8px;
  padding: 4px 10px 8px 44px; font-size: 11px; color: var(--fg-muted);
}
.opacity-slider { flex: 1; margin: 0 !important; }
.opacity-val { font-family: var(--font-mono); width: 28px; text-align: right; color: var(--fg); }

/* 视角面板 */
.view-presets { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px; }
.view-preset {
  padding: 10px 8px; border-radius: var(--radius-md);
  border: 1px solid var(--border); background: var(--bg-hover);
  cursor: pointer; text-align: center; transition: all 150ms ease-out;
}
.view-preset:hover { border-color: var(--border-strong); }
.view-preset.active { border-color: rgba(34,211,238,0.4); background: rgba(34,211,238,0.08); box-shadow: 0 0 0 1px rgba(34,211,238,0.2) inset; }
.view-preset :deep(svg) { color: var(--fg-muted); margin-bottom: 4px; }
.view-preset.active :deep(svg) { color: var(--accent); }
.vp-name { font-size: 11px; }
.vp-en { font-size: 9px; color: var(--fg-subtle); font-family: var(--font-mono); }

.compass {
  width: 110px; height: 110px; margin: 12px auto; position: relative;
  border-radius: 50%;
  background: radial-gradient(circle, var(--bg-elevated) 0%, var(--bg-base) 100%);
  border: 1px solid var(--border-strong);
  box-shadow: 0 0 24px rgba(34,211,238,0.08) inset;
}
.compass::before { content: ''; position: absolute; inset: 8px; border-radius: 50%; border: 1px dashed var(--border); }
.compass .needle { position: absolute; left: 50%; top: 50%; width: 2px; height: 42px; transform: translate(-50%, -100%) rotate(0deg); transform-origin: 50% 100%; transition: transform 120ms linear; }
.compass .needle::before {
  content: ''; position: absolute; left: 50%; top: 0;
  border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 14px solid var(--danger);
  transform: translateX(-50%); filter: drop-shadow(0 0 4px var(--danger));
}
.compass .needle::after {
  content: ''; position: absolute; left: 50%; bottom: 0;
  border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 14px solid var(--fg-subtle);
  transform: translateX(-50%);
}
.compass .dir-n, .compass .dir-s, .compass .dir-e, .compass .dir-w { position: absolute; font-family: var(--font-mono); font-size: 10px; color: var(--fg-muted); font-weight: 600; }
.compass .dir-n { top: 4px; left: 50%; transform: translateX(-50%); color: var(--danger); }
.compass .dir-s { bottom: 4px; left: 50%; transform: translateX(-50%); }
.compass .dir-e { right: 6px; top: 50%; transform: translateY(-50%); }
.compass .dir-w { left: 6px; top: 50%; transform: translateY(-50%); }
.compass .center-dot { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); transform: translate(-50%, -50%); box-shadow: 0 0 8px var(--accent-glow); }
.heading-val { text-align: center; font-family: var(--font-mono); font-size: 11px; color: var(--fg-muted); margin-top: -4px; margin-bottom: 8px; }
.heading-val b { color: var(--accent); font-weight: 600; }
.altitude-control { padding: 0 12px 8px; }
.ac-label { display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; color: var(--fg-muted); margin-bottom: 4px; }
.ac-val { font-family: var(--font-mono); color: var(--fg); font-size: 13px; }
.alt-ticks { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle); margin-top: 4px; }
.view-action { padding: 4px 12px 0; }
.view-action :deep(.ant-btn) { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }

/* 坐标 / 工具 */
.bottombar { height: 108px; }
.panel-coords { left: 16px; bottom: 124px; padding: 10px 14px; display: flex; flex-direction: row; gap: 20px; align-items: center; }
.coord-block { display: flex; flex-direction: column; gap: 2px; }
.coord-block .cl { font-size: 9px; color: var(--fg-subtle); text-transform: uppercase; letter-spacing: 1px; }
.coord-block .cv { font-family: var(--font-mono); font-size: 12px; color: var(--fg); }
.coord-sep { width: 1px; height: 24px; background: var(--border); }
.scale-bar { display: flex; align-items: center; gap: 6px; font-family: var(--font-mono); font-size: 10px; color: var(--fg-muted); }
.scale-bar .bar { width: 50px; height: 3px; background: var(--fg-muted); position: relative; }
.scale-bar .bar::before, .scale-bar .bar::after { content: ''; position: absolute; width: 1px; height: 7px; background: var(--fg-muted); top: -2px; }
.scale-bar .bar::before { left: 0; } .scale-bar .bar::after { right: 0; }
.panel-tools { right: 272px; bottom: 124px; padding: 6px; display: flex; flex-direction: column; gap: 4px; }
.tool-sep { height: 1px; background: var(--border); margin: 2px 4px; }
.tool-btn { color: var(--fg-muted); }
.tool-active { color: var(--accent) !important; border-color: rgba(34,211,238,0.3) !important; background: rgba(34,211,238,0.1) !important; }

/* 时间轴 */
.timeline-wrap { flex: 1; display: flex; flex-direction: column; padding: 8px 20px; }
.timeline-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.tl-left { display: flex; align-items: center; gap: 12px; }
.tl-title { font-size: 12px; color: var(--fg-muted); }
.tl-time { font-size: 13px; color: var(--accent); }
.tl-right { display: flex; align-items: center; gap: 6px; }
.rate-btn { color: var(--fg-muted) !important; }
.rate-active { color: var(--accent) !important; border-color: rgba(34,211,238,0.4) !important; }
.play-btn {
  width: 28px; height: 28px; border-radius: 50%; background: var(--primary); color: #fff;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  box-shadow: 0 0 12px var(--primary-glow); border: none;
}
.timeline-track { position: relative; height: 36px; background: var(--bg-elevated); border-radius: var(--radius-md); border: 1px solid var(--border); overflow: hidden; }
.timeline-ruler { position: absolute; inset: 0; display: flex; pointer-events: none; }
.timeline-ruler .tick { flex: 1; border-right: 1px solid var(--border); font-family: var(--font-mono); font-size: 9px; color: var(--fg-subtle); padding: 3px 0 0 4px; }
.timeline-ruler .tick:last-child { border-right: none; }
.timeline-progress { position: absolute; left: 0; top: 0; bottom: 0; z-index: 1; background: linear-gradient(90deg, rgba(34,211,238,0.05), rgba(34,211,238,0.15)); border-right: 2px solid var(--accent); box-shadow: 2px 0 8px var(--accent-glow); pointer-events: none; }
.timeline-event { position: absolute; top: 18px; z-index: 2; width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 8px solid var(--danger); transform: translateX(-50%); filter: drop-shadow(0 0 3px var(--danger)); pointer-events: none; }
.timeline-event.warn { border-top-color: var(--warning); filter: drop-shadow(0 0 3px var(--warning)); }
.timeline-event.info { border-top-color: var(--info); filter: drop-shadow(0 0 3px var(--info)); }
.timeline-range {
  position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; margin: 0;
  appearance: none; -webkit-appearance: none; background: transparent; cursor: pointer;
}
.timeline-range::-webkit-slider-runnable-track { height: 100%; background: transparent; }
.timeline-range::-webkit-slider-thumb { -webkit-appearance: none; width: 3px; height: 100%; background: var(--accent); border: none; border-radius: 1px; box-shadow: 0 0 8px var(--accent-glow); }
.timeline-range::-moz-range-track { height: 100%; background: transparent; }
.timeline-range::-moz-range-thumb { width: 3px; height: 36px; background: var(--accent); border: none; border-radius: 1px; }
.timeline-legend { display: flex; gap: 14px; font-size: 10px; color: var(--fg-muted); margin-top: 4px; }
.timeline-legend span { display: flex; align-items: center; gap: 4px; }
.timeline-legend i { width: 8px; height: 8px; border-radius: 2px; }
</style>
