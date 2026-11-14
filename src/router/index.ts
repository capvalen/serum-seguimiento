import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import { KV_CORREO } from '@/stores/usuario'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'login',
      component: LoginView,
    },
    {
      path: '/bienvenido',
      name: 'bienvenido',
      component: () => import('@/views/BienvenidoView.vue'),
      meta: { menu: true },
    },
    {
      path: '/atenciones/:fecha',
      name: 'atenciones-fecha',
      component: () => import('@/views/AtencionesFechaView.vue'),
      meta: { menu: true },
    },
    {
      path: '/configuracion',
      name: 'configuracion',
      component: () => import('@/views/ConfiguracionView.vue'),
      meta: { menu: true },
    },
  ],
})

/**
 * Guarda de navegación basada en el correo persistido en localStorage
 * (`kv_correo`).
 *
 * - Si hay sesión, el login redirige a /bienvenido.
 * - Si no hay sesión, cualquier ruta protegida redirige al login.
 */
router.beforeEach((to) => {
  const haySesion = Boolean(localStorage.getItem(KV_CORREO))

  if (to.name === 'login') {
    return haySesion ? { name: 'bienvenido' } : true
  }

  if (!haySesion) {
    return { name: 'login' }
  }

  return true
})

export default router
