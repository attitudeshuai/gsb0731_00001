import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: '登录' }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/RegisterView.vue'),
    meta: { public: true, title: '注册' }
  },
  {
    path: '/',
    name: 'spaces',
    component: () => import('@/views/SpacesView.vue'),
    meta: { requiresAuth: true, title: '我的空间' }
  },
  {
    path: '/spaces/:id',
    name: 'space-detail',
    component: () => import('@/views/SpaceDetailView.vue'),
    meta: { requiresAuth: true, title: '空间详情' },
    props: true
  },
  {
    path: '/whiteboard/:id',
    name: 'whiteboard-editor',
    component: () => import('@/views/WhiteboardEditorView.vue'),
    meta: { requiresAuth: true, title: '白板编辑器' },
    props: true
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 导航守卫：检查认证状态
router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore()
  authStore.initializeFromStorage()

  const isPublic = to.matched.some((record) => record.meta.public)
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)

  if (requiresAuth && !authStore.isAuthenticated) {
    next({ name: 'login', query: { redirect: to.fullPath } })
  } else if (isPublic && authStore.isAuthenticated) {
    next({ name: 'spaces' })
  } else {
    next()
  }
})

router.afterEach((to) => {
  const title = (to.meta.title as string) || '协作白板'
  document.title = `${title} - 协作白板与思维导图`
})

export default router
