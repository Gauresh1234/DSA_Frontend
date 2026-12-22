import { createRouter, createWebHistory } from 'vue-router'
import { createCustomerAuthGuard } from './guards'
import { getDashboardScrollTarget, rememberDashboardScroll } from '../services/dashboardSnapshot'

const routes = [
  {
    // The dashboard guard calls me() and falls back to /login (with a
    // redirect back) if there is no session.
    path: '/',
    redirect: '/dashboard',
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('../views/RegisterView.vue'),
  },
  {
    path: '/login',
    name: 'Login',
    meta: { guestOnly: true },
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
    path: '/dashboards',
    name: 'DSADashboards',
    component: () => import('../views/DSADashboardsView.vue'),
  },
  {
    path: '/dashboard',
    name: 'CustomerDashboard',
    meta: { requiresCustomerAuth: true },
    component: () => import('../views/CustomerDashboardView.vue'),
  },
  {
    path: '/enquiries/new',
    name: 'NewEnquiry',
    meta: { requiresCustomerAuth: true },
    component: () => import('../views/EnquiryWizardView.vue'),
  },
  {
    path: '/enquiries/:id',
    name: 'EnquiryDetails',
    meta: { requiresCustomerAuth: true },
    component: () => import('../views/EnquiryDetailsView.vue'),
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
    redirect: '/login',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,

  scrollBehavior: getDashboardScrollTarget,
})

router.beforeEach(createCustomerAuthGuard())
router.beforeEach((to, from) => {
  if (from.name === 'CustomerDashboard' && to.name !== from.name) rememberDashboardScroll(window.scrollY)
})

export default router
