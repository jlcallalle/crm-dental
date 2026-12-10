export interface DentalService {
  id: number
  name: string
  price: number | null
  active: boolean
  version: number
}
export type ServiceInput = Pick<DentalService, 'name' | 'price' | 'active'>
