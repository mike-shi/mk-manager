import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const cesiumBuildDir = path.join(rootDir, 'node_modules/cesium/Build/Cesium')
const CESIUM_STATIC_DIRS = ['Assets', 'ThirdParty', 'Widgets', 'Workers']

const MIME_TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
}

// Cesium 运行时依赖 Workers / Assets / ThirdParty / Widgets 静态资源：
// 开发时挂到 /cesium/ 中间件，构建时复制到 dist/cesium/。
function cesiumAssets() {
  return {
    name: 'cesium-assets',
    configureServer(server) {
      server.middlewares.use('/cesium', (req, res, next) => {
        const relativePath = decodeURIComponent((req.url || '').split('?')[0])
        const filePath = path.normalize(path.join(cesiumBuildDir, relativePath))
        if (!filePath.startsWith(cesiumBuildDir)) {
          next()
          return
        }
        fs.stat(filePath, (err, stat) => {
          if (err || !stat.isFile()) {
            next()
            return
          }
          const ext = path.extname(filePath).toLowerCase()
          res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
          res.setHeader('Content-Length', stat.size)
          res.setHeader('Cache-Control', 'no-cache')
          fs.createReadStream(filePath).pipe(res)
        })
      })
    },
    closeBundle() {
      const outDir = path.join(rootDir, 'dist', 'cesium')
      for (const dir of CESIUM_STATIC_DIRS) {
        fs.cpSync(path.join(cesiumBuildDir, dir), path.join(outDir, dir), { recursive: true })
      }
    },
  }
}

export default defineConfig({
  // 相对路径，兼容本地根路径与 GitHub Pages 项目子路径（/mk-manager/）
  base: './',
  plugins: [vue(), cesiumAssets()],
  server: {
    port: 5000,
  },
})
