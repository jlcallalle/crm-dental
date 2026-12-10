import type { DentalService, ServiceInput } from '~/types/service'
export function serviceErrorMessage(cause: unknown) {
  const error = cause as { data?: { data?: {message?: string}; message?: string } }
  return error.data?.data?.message ?? error.data?.message ?? 'No se pudo consultar o guardar el catálogo de servicios.'
}
export function useServiceStore() {
  const services = useState<DentalService[]>('dental-services',()=>[])
  const loaded = useState('dental-services-loaded',()=>false)
  const loadError = useState('dental-services-error',()=>'')
  const loading = useState('dental-services-loading',()=>false)
  const request = useRequestFetch()
  async function load() {
    loading.value = true; loadError.value = ''
    try { services.value = await request<DentalService[]>('/api/services'); loaded.value = true } catch (cause) { loadError.value = serviceErrorMessage(cause) }
    finally { loading.value = false }
    return true
  }
  function remember(saved: DentalService) {
    const index = services.value.findIndex(item=>item.id === saved.id)
    if (index < 0) services.value.push(saved)
    else services.value[index] = saved
    return saved
  }
  const create = async (input: ServiceInput) => remember(await request<DentalService>('/api/services',{method:'POST',body:input}))
  const update = async (item: DentalService, input: ServiceInput) => remember(await request<DentalService>(`/api/services/${item.id}`,{method:'PATCH',body:{...input,version:item.version}}))
  return { services,loaded,loading,loadError,load,create,update }
}
