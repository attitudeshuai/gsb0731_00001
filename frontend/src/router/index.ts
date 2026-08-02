import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true }
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { public: true }
    },
    {
      path: '/',
      name: 'spaces',
      component: () => import('@/views/SpacesView.vue')
    },
    {
      path: '/spaces/:id',
      name: 'space',
      component: () => import('@/views/SpaceDetailView.vue')
    },
    {
      path: '/spaces/:spaceId/whiteboards/:boardId',
      name: 'whiteboard',
      component: () => import('@/views/WhiteboardView.vue')
    }
  ]
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (auth.token && !auth.user) {
    await auth.fetchMe()
  }
  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.public && auth.isAuthenticated) {
    return { name: 'spaces' }
  }
})

export default router
