import { ref, watch } from 'vue'

// 全局共享主题状态：默认深色（贴合原 OLED 大屏风格）
const isDark = ref(true)

if (typeof document !== 'undefined') {
  document.documentElement.dataset.theme = 'dark'
  watch(isDark, (dark) => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  })
}

export function useTheme() {
  return {
    isDark,
    toggleTheme: () => {
      isDark.value = !isDark.value
    },
  }
}
