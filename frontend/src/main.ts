import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './assets/styles/main.css'

// 创建 Vue 应用，注册 Pinia 和 Router
const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
