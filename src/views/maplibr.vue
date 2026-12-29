<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import maplibregl from 'maplibre-gl'
import {
  MglMap,
  MglRasterSource,
  MglRasterLayer,
  MglGeoJsonSource,
  MglCircleLayer,
  MglSymbolLayer,
  MglNavigationControl,
  MglScaleControl,
  useMap,
} from 'vue-maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import 'vue-maplibre-gl/dist/vue-maplibre-gl.css'
import AppTopBar from '../components/AppTopBar.vue'
import { useTheme } from '../composables/useTheme'

// 合规底图：天地图 WMTS（CGCS2000 / Web Mercator）
// 请自行到天地图开放平台（console.tianditu.gov.cn）申请密钥并替换此占位符
const tk = '50c74c4881cded63bb10adcba3a65021'
const makeTiles = (layer) =>
  [0, 1, 2, 3].map(
    (i) =>
      `https://t${i}.tianditu.gov.cn/DataServer?T=${layer}&x={x}&y={y}&l={z}&tk=${encodeURIComponent(tk)}`
  )
// 天地图合规底图三档（底图 + 对应注记层）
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
const emptyStyle = { version: 8, sources: {},
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#f2f5f8' }}
  ] }

const initialCenter = [116.397, 39.908]
const initialZoom = 10

// 8 个公开地标（带名称），其余为确定性随机生成的演示点位
const landmarks = [
  [116.3975, 39.9087, '天安门', 'normal', 86],
  [116.3970, 39.9163, '故宫博物院', 'normal', 142],
  [116.4106, 39.8822, '天坛公园', 'normal', 64],
  [116.2755, 39.9998, '颐和园', 'alert', 218],
  [116.3907, 39.9918, '国家体育场', 'normal', 97],
  [116.3827, 39.9928, '国家游泳中心', 'alert', 175],
  [116.3164, 39.9834, '中关村', 'normal', 156],
  [116.3785, 39.8652, '北京南站', 'alert', 203],
].map(([lng, lat, name, status, count], i) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lng, lat] },
  properties: { id: i + 1, name, status, count },
}))

let seed = 20261223
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const generated = Array.from({ length: 600 }, (_, i) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [116.15 + rand() * 0.5, 39.70 + rand() * 0.4] },
  properties: {
    id: 100 + i,
    status: rand() > 0.82 ? 'alert' : 'normal',
    count: Math.floor(rand() * 200) + 1,
  },
}))

const landmarksCollection = { type: 'FeatureCollection', features: landmarks }
const clusterCollection = { type: 'FeatureCollection', features: [...landmarks, ...generated] }

// 默认只显示 8 个地标；切换到聚合演示时载入 608 个点
const mode = ref('landmarks')
function toggleMode() {
  mode.value = mode.value === 'landmarks' ? 'cluster' : 'landmarks'
  popup?.remove()
  popup = null
  resetView()
}

// 聚合源参数与自定义统计（簇内告警点数量）
const clusterRadius = 50
const clusterMaxZoom = 14
const clusterMinPoints = 2
const clusterProperties = {
  alertCount: ['+', ['case', ['==', ['get', 'status'], 'alert'], 1, 0]],
}

// 图层 1：聚合圆 —— step 按点数量分级设色与放大
const clustersPaint = {
  'circle-color': ['step', ['get', 'point_count'], '#3B82F6', 20, '#F59E0B', 60, '#EF4444'],
  'circle-radius': ['step', ['get', 'point_count'], 18, 20, 24, 60, 30],
  'circle-stroke-width': 2,
  'circle-stroke-color': '#0A0F1C',
}
// 图层 2：聚合数字
const clusterCountLayout = {
  'text-field': ['get', 'point_count_abbreviated'],
  'text-size': 12,
  'text-allow-overlap': true,
}
const clusterCountPaint = { 'text-color': '#E6EDF5' }
// 图层 3+：未聚合散点 —— interpolate 随缩放变大，match 按状态着色
const unclusteredPaint = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 5, 14, 9],
  'circle-color': ['match', ['get', 'status'], 'alert', '#EF4444', '#22C55E'],
  'circle-stroke-width': 1,
  'circle-stroke-color': '#f5f5f5',
}
const labelFilter = ['all', ['!', ['has', 'point_count']], ['has', 'name']]
const labelLayout = {
  'text-field': ['get', 'name'],
  'text-size': 12,
  'text-offset': [0, 1.1],
  'text-anchor': 'top',
}
const labelPaint = {
  'text-color': '#E6EDF5',
  'text-halo-color': '#0A0F1C',
  'text-halo-width': 1.5,
}
const { isDark } = useTheme()
// useMap() 返回响应式对象；不能在 MglMap 的父组件里解构 map，否则会永久拿到 undefined
const mapState = useMap()

// 深浅主题 + 底图类型共同决定地图调色
const LIGHT_BASE = {
  'raster-brightness-min': 0, 'raster-brightness-max': 1,
  'raster-contrast': 0, 'raster-saturation': 0,
}
const DARK_BASE_VEC = {
  'raster-brightness-min': 0.25, 'raster-brightness-max': 0.62,
  'raster-contrast': 0.15, 'raster-saturation': -0.35,
}
const DARK_BASE_OTHER = {
  'raster-brightness-min': 0.20, 'raster-brightness-max': 0.72,
  'raster-contrast': 0.10, 'raster-saturation': -0.20,
}

let themeApplied = false
function applyMapTheme() {
  const currentMap = mapState.map
  if (!currentMap?.getLayer('tdt-base')) return
  const darkMode = isDark.value
  const basePaint = darkMode
    ? (activeStyle.value.key === 'vec' ? DARK_BASE_VEC : DARK_BASE_OTHER)
    : LIGHT_BASE
  const stroke = darkMode ? '#0A0F1C' : '#FFFFFF'
  const text = darkMode ? '#E6EDF5' : '#1F2937'
  const halo = darkMode ? '#0A0F1C' : '#FFFFFF'

  for (const layer of ['tdt-base', 'tdt-label']) {
    if (currentMap.getLayer(layer)) {
      Object.entries(basePaint).forEach(([k, v]) => currentMap.setPaintProperty(layer, k, v))
    }
  }
  if (currentMap.getLayer('bg')) {
    currentMap.setPaintProperty('bg', 'background-color', darkMode ? '#0A0F1C' : '#F2F5F8')
  }
  for (const layer of ['unclustered-point', 'clusters']) {
    if (currentMap.getLayer(layer)) currentMap.setPaintProperty(layer, 'circle-stroke-color', stroke)
  }
  if (currentMap.getLayer('sites-label')) {
    currentMap.setPaintProperty('sites-label', 'text-color', text)
    currentMap.setPaintProperty('sites-label', 'text-halo-color', halo)
  }
  if (currentMap.getLayer('cluster-count')) {
    currentMap.setPaintProperty('cluster-count', 'text-color', text)
  }
  themeApplied = true
}

function onMapLoad() {
  applyMapTheme()
}

function onMapIdle() {
  if (!themeApplied) applyMapTheme()
}
function switchBaseStyle(index) {
  styleIndex.value = index
  const { base, labelLayer } = activeStyle.value
  mapState.map?.getSource('tdt-base')?.setTiles(makeTiles(base))
  mapState.map?.getSource('tdt-label')?.setTiles(makeTiles(labelLayer))
  applyMapTheme()
}

watch([isDark, activeStyle], () => {
  themeApplied = false
  applyMapTheme()
})

let popup = null

function showPopup(currentMap, coords, html) {
  popup?.remove()
  popup = new maplibregl.Popup({ closeButton: true, offset: 14 })
    .setLngLat(coords)
    .setHTML(html)
    .addTo(currentMap)
}

async function onMapClick({ map: currentMap, event }) {
  if (!currentMap || !event?.point || !currentMap.getLayer('unclustered-point')) return

  // 聚合模式下优先命中聚合圆：点击后飞到该簇的展开层级
  const clusterHits = currentMap.getLayer('clusters')
    ? currentMap.queryRenderedFeatures(event.point, { layers: ['clusters'] })
    : []
  if (clusterHits.length) {
    const feature = clusterHits[0]
    const props = feature.properties
    const source = currentMap.getSource('sites')
    const zoom = await source.getClusterExpansionZoom(props.cluster_id)
    showPopup(
      currentMap,
      feature.geometry.coordinates,
      `<div class="map-popup">
         <div class="map-popup-title">聚合点 ${props.point_count_abbreviated} 个</div>
         <div class="map-popup-row">告警：<span class="is-alert">${props.alertCount ?? 0}</span> 个</div>
         <div class="map-popup-row">点击圆已展开到下一级</div>
       </div>`
    )
    currentMap.easeTo({ center: feature.geometry.coordinates, zoom })
    return
  }

  const pointHits = currentMap.queryRenderedFeatures(event.point, { layers: ['unclustered-point'] })
  if (!pointHits.length) {
    popup?.remove()
    popup = null
    return
  }

  const feature = pointHits[0]
  const coords = feature.geometry.coordinates
  const props = feature.properties
  showPopup(
    currentMap,
    coords,
    `<div class="map-popup">
       <div class="map-popup-title">${props.name || `演示点位 #${props.id}`}</div>
       <div class="map-popup-row">状态：<span class="${props.status === 'alert' ? 'is-alert' : 'is-normal'}">${props.status === 'alert' ? '告警' : '正常'}</span></div>
       <div class="map-popup-row">数值：${props.count}</div>
     </div>`
  )

  // 飞行定位：平滑飞到该点位并倾斜视角
  currentMap.flyTo({ center: coords, zoom: 14, pitch: 45, duration: 1200 })
}

function resetView() {
  popup?.remove()
  popup = null
  mapState.map?.flyTo({ center: initialCenter, zoom: initialZoom, pitch: 0, bearing: 0, duration: 1200 })
}

onBeforeUnmount(() => {
  popup?.remove()
  popup = null
})
</script>

<template>
  <div class="module-root">
    <AppTopBar :online="128" :alerts="3" />

    <div class="map-stage">
      <MglMap
        :map-style="emptyStyle"
        :center="initialCenter"
        :zoom="initialZoom"
        :attribution-control="{ compact: true }"
        @map:click="onMapClick"
        @map:load="onMapLoad"
        @map:styledata="onMapIdle"
        @map:idle="onMapIdle"
      >
        <MglRasterSource
          source-id="tdt-base"
          :tiles="baseTiles"
          :tile-size="256"
          :attribution="attribution"
        >
          <MglRasterLayer layer-id="tdt-base" />
        </MglRasterSource>

        <MglRasterSource source-id="tdt-label" :tiles="labelTiles" :tile-size="256">
          <MglRasterLayer layer-id="tdt-label" />
        </MglRasterSource>

        <MglGeoJsonSource
          v-if="mode === 'cluster'"
          source-id="sites"
          :data="clusterCollection"
          :cluster="true"
          :cluster-radius="clusterRadius"
          :cluster-max-zoom="clusterMaxZoom"
          :cluster-min-points="clusterMinPoints"
          :cluster-properties="clusterProperties"
        >
          <MglCircleLayer
            layer-id="clusters"
            :filter="['has', 'point_count']"
            :paint="clustersPaint"
          />
          <MglSymbolLayer
            layer-id="cluster-count"
            :filter="['has', 'point_count']"
            :layout="clusterCountLayout"
            :paint="clusterCountPaint"
          />
          <MglCircleLayer
            layer-id="unclustered-point"
            :filter="['!', ['has', 'point_count']]"
            :paint="unclusteredPaint"
          />
          <MglSymbolLayer
            layer-id="sites-label"
            :filter="labelFilter"
            :layout="labelLayout"
            :paint="labelPaint"
          />
        </MglGeoJsonSource>

        <MglGeoJsonSource v-else source-id="sites" :data="landmarksCollection">
          <MglCircleLayer
            layer-id="unclustered-point"
            :filter="['has', 'id']"
            :paint="unclusteredPaint"
          />
          <MglSymbolLayer
            layer-id="sites-label"
            :filter="['has', 'id']"
            :layout="labelLayout"
            :paint="labelPaint"
          />
        </MglGeoJsonSource>

        <MglNavigationControl />
        <MglScaleControl />
      </MglMap>

      <div class="map-hint">
        {{ mode === 'landmarks'
          ? '天地图底图 + 8 个地标：点击点位查看详情并飞行定位'
          : '聚合演示：点击聚合圆逐级展开，点击散点查看详情' }}
      </div>
      <div class="map-tools">
        <button
          v-for="(item, i) in baseStyles" :key="item.key"
          class="map-reset" :class="{ active: styleIndex === i }"
          type="button" @click="switchBaseStyle(i)"
        >
          {{ item.label }}
        </button>
        <button class="map-reset" type="button" @click="toggleMode">
          {{ mode === 'landmarks' ? '切换聚合演示' : '仅看 8 个地标' }}
        </button>
        <button class="map-reset" type="button" @click="resetView">回到全域</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-stage {
  position: relative;
  height: 100%;
  width: 100%;
}
.map-hint,
.map-tools {
  position: absolute;
  z-index: 10;
}
.map-hint {
  top: 68px;
  left: 12px;
  font-family: var(--font-ui);
  font-size: 12px;
  color: var(--fg);
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  pointer-events: none;
}
.map-tools {
  top: 68px;
  right: 12px;
  display: flex;
  gap: 8px;
}
.map-reset {
  font-family: var(--font-ui);
  font-size: 12px;
  color: var(--fg);
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  cursor: pointer;
  transition: background 150ms ease-out;
}
.map-reset:hover {
  background: var(--bg-hover);
}
.map-reset.active {
  color: var(--accent);
  border-color: var(--accent);
}
:deep(.maplibregl-popup-content) {
  background: var(--bg-elevated);
  color: var(--fg);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 10px 12px;
  box-shadow: var(--panel-shadow);
}
:deep(.maplibregl-popup-tip) {
  border-top-color: var(--bg-elevated);
  border-bottom-color: var(--bg-elevated);
}
:deep(.maplibregl-popup-close-button) {
  color: var(--fg-muted);
}
:deep(.map-popup-title) {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
}
:deep(.map-popup-row) {
  font-size: 12px;
  color: var(--fg-muted);
  line-height: 1.7;
}
:deep(.is-alert) {
  color: var(--danger);
}
:deep(.is-normal) {
  color: var(--success);
}
</style>
