import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configurado = Boolean(url && key)
// Sessão persistida pelo Supabase Auth (sem dados de negócio no navegador).
// "Lembrar de mim": desmarcado, a sessão fica só na aba (sessionStorage) e some ao fechar o navegador.
export const lembrarDeMim = (v?: boolean): boolean => {
  try { if (v !== undefined) localStorage.setItem('gf-lembrar', v ? '1' : '0'); return localStorage.getItem('gf-lembrar') !== '0' } catch { return true }
}
const storage = {
  getItem: (k: string) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k: string, v: string) => { const [a, b] = lembrarDeMim() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]; a.setItem(k, v); b.removeItem(k) },
  removeItem: (k: string) => { localStorage.removeItem(k); sessionStorage.removeItem(k) },
}
export const supabase = createClient(url ?? 'http://localhost', key ?? 'sem-chave', { auth: { storage } })
export const msgErro = (e: any): string => {
  const m: string = e?.message ?? String(e)
  if (m.includes('row-level security')) return 'Você não tem permissão para esta operação.'
  if (m.includes('duplicate key')) return 'Já existe um registro com esse valor.'
  if (m.includes('violates foreign key')) return 'Este registro está em uso por outros dados e não pode ser removido.'
  if (m.includes('violates check constraint')) return 'Algum valor informado é inválido.'
  return m
}
