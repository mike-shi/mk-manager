import { createRouter, createWebHashHistory } from 'vue-router'
import IndexView from '../views/IndexView.vue'

const routes = [
  { path: '/', name: 'index',  component: () => import('../views/SceneView.vue'),},
  {
    path: '/scene', name: 'scene',
    component: () => import('../views/SceneView.vue'),
    meta: { title: '三维场景' },
  },
  {
    path: '/trajectory', name: 'trajectory',
    component: () => import('../views/TrajectoryView.vue'),
    meta: { title: '航迹管理' },
  },
  {
    path: '/playback', name: 'playback',
    component: () => import('../views/TrackPlaybackView.vue'),
    meta: { title: '轨迹回放' },
  },
  {
    path: '/infrastructure', name: 'infrastructure',
    component: () => import('../views/InfrastructureView.vue'),
    meta: { title: '基础设施' },
  },
  {
    path: '/ugv', name: 'ugv',
    component: () => import('../views/UgvPlaybackView.vue'),
    meta: { title: '无人车回放' },
  },
  {
    path: '/maplibr', name: 'maplibr',
    component: () => import('../views/maplibr.vue'),
    meta: { title: 'maplibr' },
  },
  {
    path: '/mapGeo', name: 'mapGeo',
    component: () => import('../views/MapGeoTest.vue'),
    meta: { title: 'mapGeo' },
  },
]

export default createRouter({
  history: createWebHashHistory(),
  routes,
})
