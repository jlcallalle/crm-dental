export default defineNuxtRouteMiddleware(async to => {
  // Request-scoped fetch forwards the HttpOnly cookie during server rendering.
  const session = await useRequestFetch()<{ user: string | null; profile: import('~/composables/useCurrentUser').CurrentUser | null }>('/api/auth/session')
  useCurrentUser().value = session.profile
  if (!session.user && to.path !== '/login') {
    return navigateTo('/login', { replace: true })
  }
  if (session.user && to.path === '/login') {
    return navigateTo('/', { replace: true })
  }
  if (session.user) {
    if (to.path.startsWith('/users') && session.profile?.role !== 'admin') return navigateTo('/', { replace: true })
    const store = usePatientStore()
    if (!store.loaded.value) await store.load()
    if (to.path === '/' || to.path === '/calendar' || to.path.startsWith('/appointments') || to.path === '/payments') {
      const agenda = useAppointmentStore()
      if (!agenda.loaded.value) await agenda.load()
    }
  }
})
