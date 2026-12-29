# HighLower 低空管理平台

基于 Vue 3 + Vite 构建的低空态势与运行管理可视化前端，涵盖三维场景、无人机航迹、轨迹回放、起降基础设施与无人车行驶回放等模块。项目目前以内置 Mock 数据驱动，适合作为产品原型与交互演示；地图底图使用带审图号的国内合规服务（天地图等），并保留版权署名。

## 核心模块

| 路由（Hash 模式） | 模块 | 主要内容 |
|---|---|---|
| `/#/` · `/#/scene` | 三维场景可视化 | 基于 Cesium 的城市级三维底图，图层分组管理、视角预设、罗盘导航、坐标拾取、禁飞区/限高区/临时空域、ADS-B 目标与气象场、时间轴回放 |
| `/#/trajectory` | 航迹管理 | 机队列表、在线目标实时遥测、偏航与禁飞区接近告警、电池/信号监控、返航控制示意 |
| `/#/playback` | 轨迹回放 | 基于 MapLibre 的二维航迹回放，飞行物、禁飞区与回放控制条 |
| `/#/infrastructure` | 基础设施管理 | 起降场、充电桩、机巢、维护站、气象站台账，泊位状态、容量环、覆盖范围与 24h 起降架次趋势 |
| `/#/ugv` | 无人车回放 | 基于 Three.js 的夜景城市道路与低模无人车，支持跟车/俯视/侧视/自由机位、播放与倍速、事件联动、遥测与速度曲线、截图与摘要导出；支持 `?t=秒&cam=follow\|top\|side\|free&paused=1` 参数 |
| `/#/maplibr` `/#/mapGeo` | 地图能力实验 | `@indoorequal/vue-maplibre-gl` 与 `vue-maplibre-gl` 的图层/聚合/事件示例 |

顶栏提供模块导航、全站搜索框、在线/告警统计及深色 / 浅色主题切换。

## 技术栈

- **框架**：Vue 3、Vue Router 4（Hash 路由）、Pinia、Vite 8
- **UI**：Ant Design Vue 4（按需引入）、自定义 SVG 图标 `AppIcon`
- **三维 / 地图 / 图形**：Cesium 1.148、MapLibre GL JS 5、`vue-maplibre-gl` 5、`@indoorequal/vue-maplibre-gl` 9、Three.js 0.188
- **样式**：CSS 变量主题 Token（`src/styles/tokens.css`），深浅色双主题

## 目录结构

```text
├── .github/workflows/deploy.yml   # GitHub Pages 自动部署工作流
├── docs/                          # 架构与接口说明等参考文档
├── mockups/                       # 静态高保真设计稿与预览入口
├── public/                        # favicon、.nojekyll
├── src/
│   ├── components/                # 顶栏、图标与无人车回放 UI 组件（ugv/）
│   ├── composables/               # useTheme 全局主题状态
│   ├── mock/                      # 各模块 Mock 数据与业务配置
│   ├── router/                    # Hash 路由定义
│   ├── styles/                    # tokens / base / layout 样式
│   ├── ugv/                       # 无人车回放模型层与 Three.js 场景层
│   └── views/                     # 各路由页面组件
├── index.html                     # 入口与 Cesium 静态资源基址配置
└── vite.config.mjs                # Vite 配置与 Cesium 静态资源构建拷贝
```

## 本地开发

需要 Node.js 22（Vite 8 要求 Node 20.19+ 或 22.12+）与 npm。

```bash
npm install
npm run dev      # 默认 http://localhost:5000
```

生产构建：

```bash
npm run build    # 产物输出到 dist/，并自动复制 Cesium 的 Assets/Workers/Widgets/ThirdParty
```

构建配置使用相对路径（`base: './'`），`index.html` 中的 `window.CESIUM_BASE_URL` 按当前页面目录解析，因此同一份产物既可在根路径运行，也可在 GitHub Pages 项目子路径下运行。

## 自动部署

仓库已配置 `.github/workflows/deploy.yml`：推送到 `main` 分支或在 Actions 页面手动触发后，自动执行依赖安装、构建并发布到 GitHub Pages。

首次使用需在仓库 **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。部署地址：`https://mike-shi.github.io/mk-manager/`。

## 地图合规说明

- 地图底图使用天地图等具备合法审图号的国内服务，页面须保留底图版权署名与审图号信息。
- 底图服务密钥请在页面中自行配置与替换，勿将个人密钥提交到公开仓库。
- `Cesium`、`MapLibre` 等仅作为渲染引擎使用。

## 说明

当前版本为演示原型，业务数据来自 `src/mock/`，不包含后端服务与真实生产接口；`docs/` 中的浙江省低空智能网联系统架构文档为业务参考材料。
