
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/register',
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/RegisterView.vue'),
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/LoginView.vue'),
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('../views/ForgotPasswordView.vue'),
  },
  {
    path: '/verify-registration-otp',
    name: 'VerifyRegistrationOtp',
    component: () => import('../views/VerifyRegistrationOtpView.vue'),
  },
  {
    path: '/dashboard',
    name: 'CustomerDashboard',
    component: () => import('../views/CustomerDashboardView.vue'),
  },
  {
    path: '/terms',
    name: 'Terms',
    component: () => import('../views/InfoPageView.vue'),
    meta: { page: 'terms' },
  },
  {
    path: '/privacy',
    name: 'Privacy',
    component: () => import('../views/InfoPageView.vue'),
    meta: { page: 'privacy' },
  },
  {
    path: '/help',
    name: 'Help',
    component: () => import('../views/InfoPageView.vue'),
    meta: { page: 'help' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/register',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,

  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
