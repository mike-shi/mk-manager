/**
 * 无人车回放 Three.js 场景总装
 * ------------------------------------------------------------------
 * 职责：渲染器 / 相机 / 灯光 / 雾 / 天空，以及各场景模块的装配、图层开关、
 * 每帧状态更新、WebGL 坐标 → 屏幕像素投影、截图。业务状态由 Vue 层驱动。
 */
import {
  DirectionalLight, FogExp2, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three'
import { sAtTime, vehiclePose } from '../route'
import { computeTelemetry } from '../telemetry'
import { buildRoad } from './road'
import { buildCity } from './city'
import { buildProps } from './props'
import { buildVehicle } from './vehicle'
import { buildRouteOverlays } from './overlays'
import { createCameraRig, dampCamera, desiredCamera } from './cameraRig'
import { COLORS, DIR_LIGHT, FOG_DENSITY, HEMI_LIGHT } from './palette'
import { skyTexture } from './textures'

const RAD_TO_DEG = 180 / Math.PI

export class UgvScene {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas
    this.reducedMotion = reducedMotion
    this.size = { w: 1, h: 1 }
    this.stats = { fps: 60, camYaw: 0 }
    this._fpsTime = 0
    this._fpsFrames = 0
    this._firstFrame = true
    this._tmpVec = new Vector3()
    this._tmpDir = new Vector3()

    // 渲染器
    this.renderer = new WebGLRenderer({
      canvas, antialias: true, alpha: false, powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setClearColor(COLORS.fog, 1)

    // 场景与大气
    this.scene = new Scene()
    this.scene.background = skyTexture()
    this.scene.fog = new FogExp2(COLORS.fog, FOG_DENSITY)

    // 相机
    this.camera = new PerspectiveCamera(52, 1, 0.1, 900)
    this.rig = createCameraRig()

    // 灯光（夜景：冷色天光 + 月光方向光）
    const hemi = new HemisphereLight(HEMI_LIGHT.sky, HEMI_LIGHT.ground, HEMI_LIGHT.intensity)
    const moon = new DirectionalLight(DIR_LIGHT.color, DIR_LIGHT.intensity)
    moon.position.set(...DIR_LIGHT.position)
    this.scene.add(hemi, moon)

    // 场景模块
    this.road = buildRoad()
    this.city = buildCity()
    this.props = buildProps()
    this.vehicle = buildVehicle()
    this.overlays = buildRouteOverlays()
    this.scene.add(this.road.group, this.city, this.props, this.vehicle.group, this.overlays.group)
    this.pose = vehiclePose(0)
  }

  /** 画布尺寸变化（CSS 像素） */
  resize(w, h) {
    const width = Math.max(1, Math.round(w))
    const height = Math.max(1, Math.round(h))
    if (width === this.size.w && height === this.size.h) return
    this.size = { w: width, h: height }
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  /** 图层开关（lanes / trajectory / perception / events 由 Vue 处理 / buildings / grid） */
  setLayers(layers) {
    this.road.markings.visible = !!layers.lanes
    this.road.grid.visible = !!layers.grid
    this.city.visible = !!layers.buildings
    this.overlays.setVisible(layers)
  }

  /**
   * 每帧更新场景状态
   * @param {number} dt 帧间隔（秒）
   * @param {number} t  回放时刻（秒）
   * @param {{ camMode: string, zoom: number, orbit: { yaw: number, pitch: number } }} view
   */
  update(dt, t, view) {
    const s = sAtTime(t)
    const pose = vehiclePose(s)
    this.pose = pose
    const telemetry = computeTelemetry(t)

    this.vehicle.setPose(pose, telemetry.steer)
    this.vehicle.tick(t)
    this.overlays.update(s, pose)

    const desired = desiredCamera({
      camMode: view.camMode, zoom: view.zoom, orbit: view.orbit, pose,
    })
    dampCamera(this.rig, desired, dt, { reducedMotion: this.reducedMotion, snap: this._firstFrame })
    this._firstFrame = false

    const cam = this.camera
    cam.position.set(this.rig.pos[0], this.rig.pos[1], this.rig.pos[2])
    cam.fov = this.rig.fov * RAD_TO_DEG
    cam.updateProjectionMatrix()
    cam.lookAt(this.rig.target[0], this.rig.target[1], this.rig.target[2])
    cam.updateMatrixWorld()

    // 相机水平朝向（0 = 正北 / -z，顺时针为正），用于罗盘刻度旋转
    const dx = this.rig.target[0] - this.rig.pos[0]
    const dz = this.rig.target[2] - this.rig.pos[2]
    this.stats.camYaw = Math.atan2(dx, -dz) * RAD_TO_DEG
  }

  /** 渲染一帧并统计帧率 */
  render(dt = 0) {
    this.renderer.render(this.scene, this.camera)
    this._fpsTime += dt
    this._fpsFrames += 1
    if (this._fpsTime >= 0.5) {
      this.stats.fps = Math.round(this._fpsFrames / this._fpsTime)
      this._fpsTime = 0
      this._fpsFrames = 0
    }
  }

  /** 世界坐标 → 画布 CSS 像素坐标（用于 HTML 标注跟随） */
  project(x, y, z) {
    const cam = this.camera
    const to = this._tmpVec.set(x - cam.position.x, y - cam.position.y, z - cam.position.z)
    cam.getWorldDirection(this._tmpDir)
    if (to.dot(this._tmpDir) <= 0.15) return { x: 0, y: 0, visible: false }
    to.set(x, y, z).project(cam)
    return {
      x: (to.x * 0.5 + 0.5) * this.size.w,
      y: (-to.y * 0.5 + 0.5) * this.size.h,
      visible: to.z > -1 && to.z < 1,
    }
  }

  /** 截取当前画面为 PNG Blob（先同步渲染一帧，避免缓冲被清空） */
  capture() {
    this.renderer.render(this.scene, this.camera)
    const canvas = this.renderer.domElement
    return new Promise((resolve) => {
      if (canvas.toBlob) canvas.toBlob((blob) => resolve(blob), 'image/png')
      else resolve(null)
    })
  }

  /** 释放 GPU 资源（共享的缓存贴图不在此销毁，以便再次进入页面复用） */
  dispose() {
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of mats) {
        if (!m) continue
        for (const key of ['map', 'emissiveMap', 'alphaMap']) {
          const tex = m[key]
          if (tex && !tex.userData?.shared) tex.dispose()
        }
        m.dispose()
      }
    })
    this.renderer.dispose()
  }
}
