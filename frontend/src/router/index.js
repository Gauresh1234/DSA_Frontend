import { createRouter, createWebHistory } from 'vue-router'
import { createCustomerAuthGuard } from './guards'

const routes = [
  {
    path: '/',
    redirect: '/login',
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

  scrollBehavior() {
    return { top: 0 }
  },
})

router.beforeEach(createCustomerAuthGuard())

export default router
