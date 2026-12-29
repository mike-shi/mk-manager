<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Input as AInput, Badge as ABadge, Avatar as AAvatar, Tooltip as ATooltip } from 'ant-design-vue'
import AppIcon from './AppIcon.vue'
import { NAV_TABS as tabs } from '../mock'
import { useTheme } from '../composables/useTheme'

const { isDark, toggleTheme } = useTheme()

const props = defineProps({
  // 在线/告警统计与搜索占位由各模块覆盖
  online: { type: [Number, String], default: 128 },
  alerts: { type: [Number, String], default: 3 },
  onlineLabel: { type: String, default: '在线' },
  alertLabel: { type: String, default: '告警' },
  searchPlaceholder: { type: String, default: '搜索地点 / 坐标 / 实体ID' },
})

const route = useRoute()
const active = computed(() => route.name)

</script>

<template>
  <header class="topbar">
    <router-link to="/" class="brand">
      <div class="logo"><AppIcon name="cube" :size="16" :stroke-width="2.5" /></div>
      <div>HighLower <span class="sub">低空管理平台</span></div>
    </router-link>

    <nav class="nav-tabs">
      <router-link
        v-for="t in tabs" :key="t.key" :to="t.to"
        class="nav-tab" :class="{ active: active === t.key, secondary: t.secondary }"
      >
        <AppIcon :name="t.icon" :size="15" />{{ t.label }}
      </router-link>
    </nav>

    <div class="spacer"></div>

    <AInput v-model:value="keyword" class="search-input" :placeholder="searchPlaceholder" allow-clear>
      <template #prefix><AppIcon name="search" :size="14" /></template>
      <template #suffix><kbd>Ctrl K</kbd></template>
    </AInput>

    <div class="stat-chip">
      <span class="dot success"></span><span class="num">{{ online }}</span><span>{{ onlineLabel }}</span>
    </div>
    <div class="stat-chip">
      <span class="dot danger"></span><span class="num">{{ alerts }}</span><span>{{ alertLabel }}</span>
    </div>
    <ATooltip :title="isDark ? '切换浅色主题' : '切换深色主题'">
      <button class="theme-toggle" type="button" @click="toggleTheme">
        <AppIcon :name="isDark ? 'sun' : 'moon'" :size="15" />
      </button>
    </ATooltip>
    <ATooltip title="用户 SH">
      <AAvatar class="user" size="32">SH</AAvatar>
    </ATooltip>
  </header>
</template>

<script>
export default {
  data() {
    return { keyword: '' }
  },
}
</script>

<style scoped>
.topbar {
  position: absolute; top: 0; left: 0; right: 0;
  height: var(--topbar-h);
  display: flex; align-items: center;
  padding: 0 var(--space-5);
  background: linear-gradient(180deg, rgba(5,8,16,0.95), rgba(5,8,16,0.75));
  border-bottom: 1px solid var(--border);
  z-index: 50;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.brand {
  display: flex; align-items: center; gap: 10px;
  flex-shrink: 0; white-space: nowrap;
  font-weight: 600; font-size: 15px; letter-spacing: 0.5px;
  color: var(--fg); text-decoration: none;
}
.brand .logo {
  width: 28px; height: 28px; border-radius: 6px;
  background: linear-gradient(135deg, var(--primary), #ff5500);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 0 16px var(--primary-glow);
}
.brand .sub { color: var(--fg-muted); font-weight: 400; font-size: 12px; }

.nav-tabs { display: flex; gap: 2px; margin-left: var(--space-6); height: 100%; align-items: center; flex-shrink: 0; }
.nav-tab {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 14px; font-size: 13px; white-space: nowrap;
  color: var(--fg-muted); text-decoration: none;
  border-radius: var(--radius-md); cursor: pointer;
  transition: all 150ms ease-out;
}
.nav-tab:hover { color: var(--fg); background: var(--bg-hover); }
.nav-tab.active {
  color: var(--accent); background: rgba(34,211,238,0.1);
  box-shadow: 0 0 0 1px rgba(34,211,238,0.2) inset;
}
.spacer { flex: 1; }

.search-input { width: 280px; }
.search-input :deep(.ant-input) { font-size: 13px; }
.search-input kbd {
  font-family: var(--font-mono); font-size: 10px;
  background: var(--bg-hover); border: 1px solid var(--border);
  padding: 1px 5px; border-radius: 3px; color: var(--fg-muted);
}
.stat-chip {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 12px; margin-left: 12px;
  background: var(--bg-elevated); border: 1px solid var(--border);
  border-radius: var(--radius-md); font-size: 12px;
  white-space: nowrap; flex-shrink: 0;
}
.stat-chip .dot { width: 6px; height: 6px; border-radius: 50%; }
.stat-chip .dot.success { background: var(--success); box-shadow: 0 0 6px var(--success); }
.stat-chip .dot.danger { background: var(--danger); box-shadow: 0 0 6px var(--danger); animation: pulse 1.2s ease-in-out infinite; }
.stat-chip .num { font-family: var(--font-mono); font-weight: 600; font-size: 13px; }
.user {
  margin-left: var(--space-3); cursor: pointer;
  background: linear-gradient(135deg, var(--accent), #0891b2) !important;
  color: #fff !important; font-weight: 600; font-size: 12px !important;
}
.theme-toggle {
  width: 32px; height: 32px; margin-left: var(--space-3);
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--fg-muted); background: var(--bg-elevated);
  border: 1px solid var(--border); border-radius: var(--radius-md);
  cursor: pointer; transition: all 150ms ease-out;
}
.theme-toggle:hover { color: var(--fg); background: var(--bg-hover); }
[data-theme='light'] .topbar {
  background: linear-gradient(180deg, rgba(255,255,255,0.96), rgba(245,247,250,0.88));
}
[data-theme='light'] .nav-tab.active {
  background: rgba(8,145,178,0.10);
  box-shadow: 0 0 0 1px rgba(8,145,178,0.20) inset;
}
/* 7 个模块导航 + 搜索栏：中等宽度下收紧间距，避免品牌名被挤压 */
@media (max-width: 1560px) {
  .nav-tabs { margin-left: var(--space-4); gap: 0; }
  .nav-tab { padding: 8px 10px; }
  .search-input { width: 200px; }
}
@media (max-width: 1240px) {
  .search-input { display: none; }
  .nav-tab { padding: 8px 8px; font-size: 12px; }
}
/* 次要入口（调试用页面）在窄屏下先让位，保证核心导航不被挤压 */
@media (max-width: 1280px) {
  .nav-tab.secondary { display: none; }
}
@media (max-width: 900px) {
  .nav-tabs { display: none; }
}
@media (max-width: 640px) {
  .topbar { padding: 0 12px; }
  .brand .sub { display: none; }
  .stat-chip { display: none; }
}
</style>
