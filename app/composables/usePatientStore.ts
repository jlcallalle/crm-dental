import type { Patient } from '~/types/dashboard'

export function patientErrorMessage(error: unknown) {
  const failure = error as { data?: { data?: { message?: string }; message?: string } }
  return failure.data?.data?.message ?? failure.data?.message ?? 'No se pudo conectar con Supabase. Inténtalo nuevamente.'
}
export function usePatientStore() {
  const patients = useState<Patient[]>('dental-patients', () => [])
  const loaded = useState('dental-patients-loaded', () => false)
  const loadError = useState('dental-patients-error', () => '')
  const request = useRequestFetch()
  async function load() {
    loadError.value = ''
    try { patients.value = await request<Patient[]>('/api/patients'); loaded.value = true } catch (cause) { loadError.value = patientErrorMessage(cause) }
  }
  function remember(saved: Patient) {
    const index = patients.value.findIndex(patient => patient.id === saved.id)
    if (index >= 0) patients.value[index] = saved
    else patients.value.unshift(saved)
    return saved
  }
  async function create(input: Omit<Patient, 'id'>) { return remember(await request<Patient>('/api/patients', { method: 'POST', body: input })) }
  async function update(id: number, changes: Partial<Patient>) {
    const current = patients.value.find(patient => patient.id === id)
    return remember(await request<Patient>(`/api/patients/${id}`, { method: 'PATCH', body: { version: current?.version, changes } }))
  }
  async function remove(patient: Patient) {
    const saved = await request<Patient>(`/api/patients/${patient.id}`,{method:'DELETE',body:{version:patient.version}})
    patients.value = patients.value.filter(item=>item.id !== patient.id)
    return saved
  }
  async function restore(patient: Patient) { return remember(await request<Patient>(`/api/patients/${patient.id}/restore`,{method:'POST',body:{version:patient.version}})) }
  return { patients, loaded, loadError, load, create, update, remove, restore, remember }
}
