import assert from 'node:assert/strict'
import test from 'node:test'
import { patientSessions } from '../app/utils/patient-sessions.ts'
const session=(id,patientId,date,time,status='asistio')=>({id,patientId,date,time,status,dentist:'Profesional',treatment:'Evaluación'})
test('history isolates the patient and sorts dates and times without mutating the agenda',()=>{
  const source=[session(1,7,'2026-12-01','08:00'),session(2,8,'2027-01-01','09:00'),session(3,7,'2026-12-02','08:00'),session(4,7,'2026-12-02','10:00')]
  const snapshot=structuredClone(source)
  assert.deepEqual(patientSessions(source,7).map(item=>item.id),[4,3,1])
  assert.deepEqual(source,snapshot)
  assert.deepEqual(patientSessions(source,99),[])
})
test('status filters retain cancelled, future and missed records only when requested',()=>{
  const source=[session(1,7,'2026-12-01','08:00'),session(2,7,'2027-01-01','09:00','programado'),session(3,7,'2026-12-02','08:00','cancelada'),session(4,7,'2026-12-02','10:00','no_asistio'),session(5,8,'2026-12-02','10:00')]
  assert.equal(patientSessions(source,7).length,4)
  for(const [status,id] of [['asistio',1],['programado',2],['cancelada',3],['no_asistio',4]]) assert.deepEqual(patientSessions(source,7,status).map(item=>item.id),[id])
})
