import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { supabase, msgErro } from '../lib/supabase'
import { buscar, opcoes, useCategorias, useInvalidar, useTabela, type Opcao } from '../lib/data'
import type { Row } from '../lib/types'
import { hoje } from '../lib/format'
import { useAuth } from '../auth/AuthProvider'
import { Aviso, Carregando, Label, Modal, PageHeader, Vazio } from '../components/ui'

export type Lookup = 'lotes' | 'lotes_ativos' | 'fornecedores' | 'clientes' | 'produtos' | { cat: string }
export interface Field {
  name: string; label: string; tipo: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox' | 'tel'
  required?: boolean; step?: string; min?: number; padrao?: any; hint?: string
  opcoes?: Opcao[]; lookup?: Lookup; showIf?: (v: Row) => boolean; metade?: boolean
  calc?: (v: Row) => string | null   // texto calculado exibido sob o campo
}
export interface Column { key: string; label: string; render?: (r: Row) => ReactNode; right?: boolean }
export interface CrudConfig {
  tabela: string; fonte?: string; titulo: string; sub?: string; select?: string; ordem?: { col: string; asc?: boolean }
  colunas: Column[]; campos: Field[]; botaoNovo: string; modulo: string
  filtroLote?: boolean; filtroData?: string
  validar?: (v: Row) => string | null
  acoes?: (r: Row) => ReactNode
  rodape?: (rows: Row[]) => ReactNode
  topo?: ReactNode; extra?: ReactNode
  aposSalvar?: () => void
  somenteGerente?: boolean // exclusão
}

function useOpcoesCampo(f: Field): Opcao[] {
  const lk = f.lookup
  const lotes = useTabela('lotes', '*', { col: 'data_entrada' })
  const forn = useTabela('fornecedores', '*', { col: 'nome', asc: true })
  const cli = useTabela('clientes', '*', { col: 'nome', asc: true })
  const prod = useTabela('produtos', '*', { col: 'nome', asc: true })
  const cat = useCategorias(typeof lk === 'object' ? lk.cat : '')
  if (!lk) return f.opcoes ?? []
  if (typeof lk === 'object') return cat
  if (lk === 'lotes') return opcoes(lotes.data)
  if (lk === 'lotes_ativos') return opcoes(lotes.data?.filter((l) => l.status === 'em_andamento'))
  if (lk === 'fornecedores') return opcoes(forn.data?.filter((x) => x.ativo))
  if (lk === 'clientes') return opcoes(cli.data?.filter((x) => x.ativo))
  return opcoes(prod.data?.filter((x) => x.ativo))
}

function Campo({ f, v, set }: { f: Field; v: Row; set: (k: string, x: any) => void }) {
  const ops = useOpcoesCampo(f)
  if (f.showIf && !f.showIf(v)) return null
  const val = v[f.name] ?? ''
  const calc = f.calc?.(v)
  let el: ReactNode
  if (f.tipo === 'select') el = (
    <select value={val} required={f.required} onChange={(e) => set(f.name, e.target.value)}>
      <option value="">{f.required ? 'Selecione…' : '— nenhum —'}</option>{ops.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>)
  else if (f.tipo === 'textarea') el = <textarea rows={2} value={val} onChange={(e) => set(f.name, e.target.value)} />
  else if (f.tipo === 'checkbox') el = <input type="checkbox" checked={!!v[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
  else el = <input type={f.tipo === 'number' ? 'number' : f.tipo} inputMode={f.tipo === 'number' ? 'decimal' : undefined} step={f.step ?? (f.tipo === 'number' ? 'any' : undefined)} min={f.min} required={f.required} value={val} onChange={(e) => set(f.name, e.target.value)} />
  return <div className={f.metade === false || f.tipo === 'textarea' ? 'sm:col-span-2' : ''}><Label label={f.label + (f.required ? ' *' : '')} hint={f.hint}>{el}</Label>{calc && <div className="mt-1 text-sm font-semibold text-brand-800">{calc}</div>}</div>
}

export function Formulario({ cfg, inicial, onClose }: { cfg: CrudConfig; inicial: Row | null; onClose: () => void }) {
  const invalidar = useInvalidar()
  const [v, setV] = useState<Row>(() => {
    const base: Row = {}
    for (const f of cfg.campos) base[f.name] = inicial ? inicial[f.name] ?? (f.tipo === 'checkbox' ? false : '') : f.padrao ?? (f.tipo === 'date' && f.name.startsWith('data') ? hoje() : f.tipo === 'checkbox' ? false : '')
    return base
  })
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const set = (k: string, x: any) => setV((o) => ({ ...o, [k]: x }))

  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setErro(null)
    const msg = cfg.validar?.(v); if (msg) return setErro(msg)
    const payload: Row = {}
    for (const f of cfg.campos) {
      if (f.showIf && !f.showIf(v)) { payload[f.name] = null; continue }
      const x = v[f.name]
      payload[f.name] = f.tipo === 'checkbox' ? !!x : x === '' || x === undefined ? null : f.tipo === 'number' ? Number(x) : x
    }
    setSalvando(true)
    const q = inicial ? supabase.from(cfg.tabela).update(payload).eq('id', inicial.id) : supabase.from(cfg.tabela).insert(payload)
    const { error } = await q
    setSalvando(false)
    if (error) return setErro(msgErro(error))
    invalidar(); cfg.aposSalvar?.(); onClose()
  }
  return (
    <Modal titulo={inicial ? `Editar — ${cfg.titulo}` : cfg.botaoNovo} onClose={onClose}>
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">{cfg.campos.map((f) => <Campo key={f.name} f={f} v={v} set={set} />)}</div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary min-w-32" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  )
}

export function CrudPage({ cfg }: { cfg: CrudConfig }) {
  const { can, isManager } = useAuth()
  const invalidar = useInvalidar()
  const [params, setParams] = useSearchParams()
  const [editando, setEditando] = useState<Row | null>(null)
  const [novo, setNovo] = useState(params.get('novo') === '1')
  const [busca, setBusca] = useState('')
  const [lote, setLote] = useState('')
  const [de, setDe] = useState(''); const [ate, setAte] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [filtroAberto, setFiltroAberto] = useState(false)
  const lotes = useTabela('lotes', '*', { col: 'data_entrada' })
  const select = cfg.select ?? '*'
  const q = useQuery({ queryKey: ['t', cfg.fonte ?? cfg.tabela, select], queryFn: () => buscar(cfg.fonte ?? cfg.tabela, select, cfg.ordem ?? { col: 'created_at' }) })
  const podeEscrever = can(cfg.modulo)

  const rows = useMemo(() => (q.data ?? []).filter((r) => {
    if (lote && r.lote_id !== lote) return false
    const dc = cfg.filtroData; if (dc && ((de && r[dc] < de) || (ate && r[dc] > ate))) return false
    return !busca || JSON.stringify(r).toLowerCase().includes(busca.toLowerCase())
  }), [q.data, busca, lote, de, ate, cfg.filtroData])

  async function excluir(r: Row) {
    if (!confirm('Excluir este registro? A ação fica registrada no histórico de alterações.')) return
    const { error, count } = await supabase.from(cfg.tabela).delete({ count: 'exact' }).eq('id', r.id)
    if (error) return setErro(msgErro(error))
    if (!count) return setErro('Somente administradores e gerentes podem excluir registros.')
    invalidar()
  }
  const temFiltro = !!(cfg.filtroLote || cfg.filtroData)
  const filtrosAtivos = [lote, de, ate].filter(Boolean).length
  const filtrosEl = (
    <>
      {cfg.filtroLote && <select className="sm:!w-auto" value={lote} onChange={(e) => setLote(e.target.value)}><option value="">Todos os lotes</option>{opcoes(lotes.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
      {cfg.filtroData && <><input type="date" className="sm:!w-auto" value={de} onChange={(e) => setDe(e.target.value)} aria-label="De" /><input type="date" className="sm:!w-auto" value={ate} onChange={(e) => setAte(e.target.value)} aria-label="Até" /></>}
    </>)
  const botoes = (r: Row) => (
    <>
      {cfg.acoes?.(r)}
      {podeEscrever && <button className="btn-icon text-slate-500 hover:bg-slate-100" aria-label="Editar" onClick={() => setEditando(r)}><Pencil size={18} /></button>}
      {isManager && <button className="btn-icon text-red-500 hover:bg-red-50" aria-label="Excluir" onClick={() => excluir(r)}><Trash2 size={18} /></button>}
    </>)
  const fechar = () => { setNovo(false); setEditando(null); if (params.has('novo')) { params.delete('novo'); setParams(params, { replace: true }) } }

  return (
    <div>
      <PageHeader titulo={cfg.titulo} sub={cfg.sub}>
        {cfg.extra}
        {podeEscrever && <button className="btn-primary" onClick={() => setNovo(true)}><Plus size={18} />{cfg.botaoNovo}</button>}
      </PageHeader>
      {cfg.topo}
      <div className="card mb-2 flex items-center gap-2 !p-2 sm:mb-3 sm:!p-4">
        <div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3.5 text-slate-400" /><input className="!rounded-full pl-9" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {temFiltro && <button className="btn-ghost relative sm:hidden" aria-label="Filtros" onClick={() => setFiltroAberto(true)}><SlidersHorizontal size={18} />{filtrosAtivos > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">{filtrosAtivos}</span>}</button>}
        <div className="hidden gap-2 sm:flex">{filtrosEl}</div>
      </div>
      {filtroAberto && <Modal titulo="Filtros" onClose={() => setFiltroAberto(false)}><div className="space-y-3">{filtrosEl}<button className="btn-primary w-full" onClick={() => setFiltroAberto(false)}>Aplicar</button></div></Modal>}
      {erro && <div className="mb-3"><Aviso tipo="erro">{erro}</Aviso></div>}
      {!q.isLoading && !q.error && rows.length > 0 && (
        <div className="space-y-1.5 sm:hidden">
          {rows.map((r) => (
            <div key={r.id} className="card !p-2.5">
              <div className="mb-0.5 flex items-start justify-between gap-2"><div className="min-w-0 text-base">{cfg.colunas[0].render ? cfg.colunas[0].render(r) : String(r[cfg.colunas[0].key] ?? '—')}</div><div className="-mr-1.5 -mt-1.5 flex shrink-0">{botoes(r)}</div></div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[13px]">
                {cfg.colunas.slice(1, 7).map((c) => (<div key={c.key} className="min-w-0"><dt className="text-[11px] text-slate-500">{c.label}</dt><dd className="truncate font-medium">{c.render ? c.render(r) : String(r[c.key] ?? '—')}</dd></div>))}
              </dl>
            </div>))}
        </div>)}
      <div className={`card overflow-x-auto !p-0 ${!q.isLoading && !q.error && rows.length > 0 ? 'hidden sm:block' : ''}`}>
        {q.isLoading ? <Carregando /> : q.error ? <div className="p-4"><Aviso tipo="erro">{msgErro(q.error)}</Aviso></div> : rows.length === 0 ? <Vazio texto="Nenhum registro encontrado." /> : (
          <table className="w-full">
            <thead className="border-b bg-slate-50"><tr>{cfg.colunas.map((c) => <th key={c.key} className={`th ${c.right ? '!text-right' : ''}`}>{c.label}</th>)}<th className="th" /></tr></thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-brand-50/50">
                  {cfg.colunas.map((c) => <td key={c.key} className={`td ${c.right ? 'text-right tabular-nums' : ''}`}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}
                  <td className="td whitespace-nowrap text-right"><div className="flex justify-end">{botoes(r)}</div></td>
                </tr>))}
            </tbody>
            {cfg.rodape && <tfoot className="border-t bg-slate-50 font-semibold">{cfg.rodape(rows)}</tfoot>}
          </table>)}
      </div>
      {(novo || editando) && <Formulario cfg={cfg} inicial={editando} onClose={fechar} />}
    </div>
  )
}
