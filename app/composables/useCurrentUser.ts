export interface CurrentUser {
  id: string
  email: string
  name: string
  role: 'admin' | 'staff'
  active: boolean
}
export const useCurrentUser = () => useState<CurrentUser | null>('dental-current-user', () => null)
