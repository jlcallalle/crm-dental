// Keep previously shared links working while modules use Nuxt page routes.
export default defineNuxtRouteMiddleware(to => {
  if (to.path !== '/' || typeof to.query.panel !== 'string') return
  const routes: Record<string, string> = {
    patients: '/patients',
    patient: '/patients/create',
    appointment: '/appointments/create'
  }
  const destination = routes[to.query.panel]
  if (destination) return navigateTo(destination, { replace: true, redirectCode: 301 })
})
