import { useQuery } from '@tanstack/react-query'
import { getJson } from '../api'
import { authClient } from '../auth-client'
import { z } from 'zod'
import styles from './form.module.css'

export function GoogleButton() {
  const { data } = useQuery({
    queryKey: ['sign-in-options'],
    queryFn: () => getJson('/api/sign-in-options', z.object({ google: z.boolean() })),
    staleTime: Infinity,
  })
  if (!data?.google) return null
  return (
    <button
      type="button"
      className={styles.secondary}
      onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: '/', errorCallbackURL: '/dang-nhap' })}
    >
      Tiếp tục với Google
    </button>
  )
}
