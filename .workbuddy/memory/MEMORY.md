# vue-search 项目长期要点

## 地图合规
- 项目为「HighLower 低空管理平台」，地图一律使用天地图等有审图号的国内合规底图并保留版权署名；MapLibre 仅作渲染引擎。底图密钥由用户自行配置在页面里，不写入记忆。

## vue-maplibre-gl@5.6.1 用法约定（已踩坑验证）
- 模板组件标签统一用 PascalCase（`MglGeoJsonSource` 大写 J）；图层组件必须嵌套在对应 Source 组件的默认插槽内。
- 所有图层的 `filter` 必须显式传入（如 `['has', 'id']`），否则默认 `false` 会过滤掉全部要素。
- 在 `MglMap` 的父组件里写 `const mapState = useMap()`，用 `mapState.map` 访问地图；不能解构 `map`。
- Source / Layer 组件不响应 `paint`、`layout`、`tiles`、`data` 变化，动态更新走原生 `setPaintProperty` / `setTiles` / `setData`；图层在 `map:load` 之后才挂载，初始化放在 `map:styledata` / `map:idle`。
- 地图事件带 `map:` 前缀（`@map:click`，载荷为 `{ map, event }`）；`getClusterExpansionZoom` 返回 Promise。
- `line-dasharray` 属于 paint，不是 layout。
- 没有内置图片组件，自定义图标用 `map.addImage` + SDF 图像数据。

## 主题
- 全局主题状态在 `src/composables/useTheme.js`（默认深色）；CSS 变量在 `src/styles/tokens.css`，浅色通过 `[data-theme='light']` 覆盖；新增页面若硬编码颜色需同时提供浅色覆盖。

## 组件坑
- ant-design-vue 的 `Switch` 会 emit 名为 `click` 的事件且首参是布尔值，不能写 `@click.stop`（会报 `e.stopPropagation is not a function` 并中断 `update:checked`）；阻止冒泡要包一层原生元素 `<span @click.stop>`。

## 页面入口
- `/#/maplibr` MapLibre 学习页；`/#/playback` 轨迹回放（飞行物三角、禁飞区红色圆、回放控制）；`/#/scene` Cesium 三维场景；`/#/ugv` 无人车轨迹回放（Three.js，代码在 `src/ugv/` 与 `src/components/ugv/`，支持 `?t=秒&cam=follow|top|side|free&paused=1`）。
