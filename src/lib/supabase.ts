import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configurado = Boolean(url && key)
// Sessão persistida pelo Supabase Auth (sem dados de negócio no navegador).
export const supabase = createClient(url ?? 'http://localhost', key ?? 'sem-chave')
export const msgErro = (e: any): string => {
  const m: string = e?.message ?? String(e)
  if (m.includes('row-level security')) return 'Você não tem permissão para esta operação.'
  if (m.includes('duplicate key')) return 'Já existe um registro com esse valor.'
  if (m.includes('violates foreign key')) return 'Este registro está em uso por outros dados e não pode ser removido.'
  if (m.includes('violates check constraint')) return 'Algum valor informado é inválido.'
  return m
}
