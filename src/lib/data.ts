import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import type { Row } from './types'

export async function buscar(tabela: string, select = '*', ordem?: { col: string; asc?: boolean }, filtros?: (q: any) => any): Promise<Row[]> {
  let q: any = supabase.from(tabela).select(select)
  if (filtros) q = filtros(q)
  if (ordem) q = q.order(ordem.col, { ascending: ordem.asc ?? false })
  const { data, error } = await q.limit(5000)
  if (error) throw error
  return data ?? []
}
export const useTabela = (tabela: string, select = '*', ordem?: { col: string; asc?: boolean }) =>
  useQuery({ queryKey: ['t', tabela, select], queryFn: () => buscar(tabela, select, ordem) })
export const useInvalidar = () => { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ['t'] }) }

export type Opcao = { value: string; label: string }
export const opcoes = (rows: Row[] | undefined, label = 'nome'): Opcao[] => (rows ?? []).map((r) => ({ value: r.id, label: r[label] }))
export function useCategorias(tipo: string): Opcao[] {
  const { data } = useTabela('categorias', '*', { col: 'nome', asc: true })
  return (data ?? []).filter((c) => c.tipo === tipo && c.ativo).map((c) => ({ value: c.nome, label: c.nome }))
}
