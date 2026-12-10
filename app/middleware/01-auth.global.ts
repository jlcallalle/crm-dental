export default defineNuxtRouteMiddleware(async to => {
  // Request-scoped fetch forwards the HttpOnly cookie during server rendering.
  const session = await useRequestFetch()<{ user: string | null }>('/api/auth/session')
  if (!session.user && to.path !== '/login') {
    return navigateTo('/login', { replace: true })
  }
  if (session.user && to.path === '/login') {
    return navigateTo('/', { replace: true })
  }
  if (session.user) {
    const store = usePatientStore()
    if (!store.loaded.value) await store.load()
  }
})
