import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAuthStore } from '@/stores/auth'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// Hydrate current user before mounting (best effort).
const auth = useAuthStore()
auth.fetchMe().finally(() => {
  app.mount('#app')
})
