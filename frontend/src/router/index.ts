import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import SpacesView from '../views/SpacesView.vue'
import SpaceDetailView from '../views/SpaceDetailView.vue'
import BoardEditorView from '../views/BoardEditorView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/spaces' },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
    { path: '/spaces', name: 'spaces', component: SpacesView },
    { path: '/spaces/:id', name: 'space-detail', component: SpaceDetailView },
    { path: '/boards/:id', name: 'board-editor', component: BoardEditorView },
  ],
})

router.beforeEach((to) => {
  const token = localStorage.getItem('token')
  const isAuthPage = to.path === '/login' || to.path === '/register'
  if (!token && !isAuthPage) {
    return { path: '/login' }
  }
  if (token && isAuthPage) {
    return { path: '/spaces' }
  }
  return true
})

export default router
