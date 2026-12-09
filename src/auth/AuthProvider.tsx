import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { DEFAULT_CONFIG, type Config, type Role } from '../lib/types'

export interface Profile { id: string; nome: string; email: string; role: Role; ativo: boolean; modulos: string[] }
interface Ctx {
  session: Session | null; profile: Profile | null; carregando: boolean; recuperando: boolean; fimRecuperacao: () => void; config: Config
  can: (modulo: string) => boolean; isAdmin: boolean; isManager: boolean; sair: () => Promise<void>
}
const C = createContext<Ctx>(null as any)
export const useAuth = () => useContext(C)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [iniciou, setIniciou] = useState(false)
  const [recuperando, setRecuperando] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setIniciou(true) })
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecuperando(true); setSession(s) })
    return () => data.subscription.unsubscribe()
  }, [])
  const perfil = useQuery({
    queryKey: ['perfil', session?.user.id], enabled: !!session,
    queryFn: async () => (await supabase.from('profiles').select('*').eq('id', session!.user.id).single()).data as Profile | null,
  })
  const cfg = useQuery({
    queryKey: ['config'], enabled: !!session,
    queryFn: async () => (await supabase.from('configuracoes').select('*').eq('id', 1).single()).data as Config | null,
  })
  const profile = perfil.data ?? null
  const isManager = !!profile?.ativo && (profile.role === 'administrador' || profile.role === 'gerente')
  const value: Ctx = {
    session, profile, config: cfg.data ?? DEFAULT_CONFIG, recuperando, fimRecuperacao: () => setRecuperando(false),
    carregando: !iniciou || (!!session && perfil.isLoading),
    isAdmin: !!profile?.ativo && profile.role === 'administrador', isManager,
    can: (m) => isManager || (!!profile?.ativo && profile.modulos.includes(m)),
    sair: async () => { await supabase.auth.signOut() },
  }
  return <C.Provider value={value}>{children}</C.Provider>
}
