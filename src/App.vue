<script setup>
import { computed } from 'vue'
import { theme, ConfigProvider as AConfigProvider } from 'ant-design-vue'
import { useTheme } from './composables/useTheme'

const { isDark } = useTheme()

// 组件库主题：随全局 isDark 切换暗色 / 亮色算法，并与设计 Token 对齐
const themeConfig = computed(() => ({
  algorithm: isDark.value ? theme.darkAlgorithm : theme.defaultAlgorithm,
  token: {
    colorPrimary: isDark.value ? '#22D3EE' : '#0891B2',
    colorInfo: '#3B82F6',
    colorSuccess: '#22C55E',
    colorWarning: '#F59E0B',
    colorError: '#EF4444',
    colorBgBase: isDark.value ? '#0A0F1C' : '#FFFFFF',
    colorTextBase: isDark.value ? '#E6EDF5' : '#1F2937',
    colorBorder: isDark.value ? 'rgba(120,160,220,0.16)' : 'rgba(15,23,42,0.14)',
    fontFamily: "'Fira Sans', system-ui, sans-serif",
    fontSize: 13,
    borderRadius: 6,
    controlHeight: 32,
  },
  components: {
    Table: {
      headerBg: isDark.value ? 'rgba(10,15,28,0.9)' : '#F8FAFC',
      headerColor: isDark.value ? '#5A6478' : '#64748B',
      rowHoverBg: isDark.value ? 'rgba(34,211,238,0.06)' : 'rgba(8,145,178,0.06)',
      borderColor: isDark.value ? 'rgba(120,160,220,0.12)' : 'rgba(15,23,42,0.10)',
    },
  },
}))
</script>

<template>
  <AConfigProvider :theme="themeConfig">
    <router-view />
  </AConfigProvider>
</template>
