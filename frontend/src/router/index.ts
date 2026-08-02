import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/spaces' },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
  { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue'), meta: { public: true } },
  { path: '/spaces', name: 'spaces', component: () => import('@/views/SpacesView.vue') },
  { path: '/spaces/:spaceId', name: 'space', component: () => import('@/views/SpaceDetailView.vue'), props: true },
  { path: '/whiteboards/:whiteboardId', name: 'whiteboard', component: () => import('@/views/WhiteboardView.vue'), props: true }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.public && auth.isAuthenticated) {
    return { name: 'spaces' }
  }
  return true
})

export default router
