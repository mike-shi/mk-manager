import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import {createPinia} from "pinia";

import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'

const pinia = createPinia();

// 组件在各视图内按需局部引入，这里只挂载路由；
// 全局主题通过 App.vue 的 ConfigProvider 注入，避免整包引入组件库。
createApp(App).use(router).use(pinia).mount('#app')
