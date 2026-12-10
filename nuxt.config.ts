// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  runtimeConfig: {
    supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
    supabaseSecretKey: '',
    sessionPassword: '',
    decolectaApiKey: ''
  },
  css: [
    '~/assets/theme/css/bootstrap.min.css',
    '~/assets/theme/css/icons.min.css',
    '~/assets/theme/css/app.min.css',
    '~/assets/theme/css/app-layouts-default-vue.css',
    '~/assets/theme/css/app-pages-index-vue.css',
    '~/assets/theme/css/app-pages-patients-index-vue.css',
    '~/assets/theme/css/sidebar.css',
    '~/assets/css/dental.css',
    '~/assets/css/clinical.css',
    '~/assets/css/odontogram.css',
    '~/assets/theme/css/app-pages-calendar-index-vue.css',
    '~/assets/css/calendar.css'
  ],
  app: {
    head: {
      title: 'Dashboard | CRM Dental',
      htmlAttrs: { lang: 'es' },
      meta: [{ name: 'description', content: 'Panel de gestión de pacientes y citas de tu clínica dental.' }]
    }
  }
})
