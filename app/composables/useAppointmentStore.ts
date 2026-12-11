import type { Appointment } from '~/types/dashboard'
export function appointmentErrorMessage(cause:unknown) {
  const error=cause as {data?:{data?:{message?:string};message?:string}}
  return error.data?.data?.message ?? error.data?.message ?? 'No se pudo consultar o guardar la cita. Inténtalo nuevamente.'
}
export function useAppointmentStore() {
  const appointments=useState<Appointment[]>('dental-appointments',()=>[])
  const pending=useState<Appointment[]>('dental-appointments-pending',()=>[])
  const loaded=useState('dental-appointments-loaded',()=>false)
  const loading=useState('dental-appointments-loading',()=>false)
  const loadError=useState('dental-appointments-error',()=>'')
  const request=useRequestFetch()
  async function load() {
    loading.value=true; loadError.value=''
    try {
      const saved=await request<Appointment[]>('/api/appointments')
      // Preserve the former in-memory agenda until the user reviews and registers it.
      for (const item of appointments.value.filter(item=>!item.version)) {
        if (!pending.value.some(previous=>previous.id===item.id)) pending.value.push({...item})
      }
      appointments.value=saved;loaded.value=true
    }
    catch(cause) {loadError.value=appointmentErrorMessage(cause)}
    finally {loading.value=false}
  }
  function remember(saved:Appointment) {
    const index=appointments.value.findIndex(item=>item.id===saved.id)
    if (index<0) appointments.value.push(saved)
    else appointments.value[index]=saved
    return saved
  }
  const create=async(input:Omit<Appointment,'id'|'version'|'updatedAt'>)=>remember(await request<Appointment>('/api/appointments',{method:'POST',body:input}))
  const update=async(item:Appointment,changes:Partial<Appointment>)=>remember(await request<Appointment>(`/api/appointments/${item.id}`,{method:'PATCH',body:{changes,version:item.version}}))
  async function remove(item:Appointment) {
    const deleted=await request<Appointment>(`/api/appointments/${item.id}`,{method:'DELETE',body:{version:item.version},retry:0})
    appointments.value=appointments.value.filter(previous=>previous.id!==deleted.id)
    return deleted
  }
  return {appointments,pending,loaded,loading,loadError,load,create,update,remove}
}
