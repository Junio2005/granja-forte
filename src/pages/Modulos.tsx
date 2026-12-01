import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts'
import { Paperclip, Printer } from 'lucide-react'
import { CrudPage } from '../modules/CrudPage'
import { abatesCfg, clientesCfg, fornecedoresCfg, lotesCfg, mortalidadeCfg, movimentosCfg, pesagensCfg, racaoComprasCfg, racaoConsumoCfg, sanidadeCfg, vendasCfg } from '../modules/configs'
import { evolucaoPeso, addDias } from '../lib/calc'
import { useTabela, useInvalidar, useCategorias } from '../lib/data'
import { brl, dataBR, hoje, kg, num, pct } from '../lib/format'
import { supabase, msgErro } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { Aviso, Carregando, PageHeader, Stat } from '../components/ui'
import type { CrudConfig } from '../modules/CrudPage'
import type { Row } from '../lib/types'

export const LotesPage = () => <CrudPage cfg={lotesCfg} />
export const MortalidadePage = () => {
  const lotes = useTabela('v_lotes_resumo', '*', { col: 'data_entrada' })
  const { config } = useAuth()
  const ativos = (lotes.data ?? []).filter((l) => l.status === 'em_andamento')
  const topo = ativos.length > 0 && (
    <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {ativos.map((l) => <Stat key={l.id} label={l.nome} valor={pct(l.mortalidade_pct)} sub={`${num(l.mortos)} mortas · ${num(l.vivas)} vivas de ${num(l.comprados)}`} tom={Number(l.mortalidade_pct) > config.limite_mortalidade_pct ? 'ruim' : 'bom'} />)}
    </div>)
  return <CrudPage cfg={{ ...mortalidadeCfg, topo }} />
}
export const ClientesPage = () => <CrudPage cfg={clientesCfg} />
export const FornecedoresPage = () => <CrudPage cfg={fornecedoresCfg} />
export const AbatePage = () => <CrudPage cfg={abatesCfg} />

export function RacaoPage() {
  const [aba, setAba] = useState<'compras' | 'consumo'>(useSearchParams()[0].get('novo') === 'consumo' ? 'consumo' : 'compras')
  const saldo = useTabela('v_racao_saldo'); const prec = useTabela('v_racao_preco_medio'); const lotes = useTabela('v_lotes_resumo')
  const { config } = useAuth()
  const total = (saldo.data ?? []).reduce((s, r) => s + Number(r.saldo_kg), 0)
  const topo = (
    <>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Saldo total de ração" valor={kg(total, 1)} tom={total < config.limite_estoque_racao_kg ? 'ruim' : 'bom'} sub={total < config.limite_estoque_racao_kg ? 'Estoque baixo' : undefined} />
        {(saldo.data ?? []).map((r) => <Stat key={r.tipo} label={`Saldo ${r.tipo}`} valor={kg(r.saldo_kg, 1)} sub={`Comprado ${kg(r.comprado_kg, 0)} · consumido ${kg(r.consumido_kg, 0)} · ${brl((prec.data ?? []).find((p) => p.tipo === r.tipo)?.preco_medio_kg)}/kg`} tom={Number(r.saldo_kg) < config.limite_estoque_racao_kg ? 'ruim' : 'neutro'} />)}
      </div>
      <div className="card mb-3 overflow-x-auto !p-0"><table className="w-full"><thead className="border-b bg-slate-50"><tr>{['Lote', 'Ração consumida', 'Custo de alimentação', 'Custo por ave'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{(lotes.data ?? []).filter((l) => l.racao_kg > 0).map((l) => <tr key={l.id}><td className="td font-semibold">{l.nome}</td><td className="td">{kg(l.racao_kg, 1)}</td><td className="td">{brl(l.custo_racao)}</td><td className="td">{brl(l.custo_racao / Math.max(1, l.comprados - l.mortos))}</td></tr>)}</tbody></table></div>
      <div className="mb-3 flex gap-2">{(['compras', 'consumo'] as const).map((a) => <button key={a} onClick={() => setAba(a)} className={`rounded-full px-4 py-2 text-sm font-semibold ${aba === a ? 'bg-brand-900 text-white' : 'bg-white text-slate-600'}`}>{a === 'compras' ? 'Compras' : 'Consumo por lote'}</button>)}</div>
    </>)
  return <CrudPage key={aba} cfg={{ ...(aba === 'compras' ? racaoComprasCfg : racaoConsumoCfg), titulo: 'Controle de ração', sub: 'Saldo = compras − consumo. O consumo é bloqueado se exceder o saldo.', topo }} />
}

export function PesagemPage() {
  const pes = useTabela('pesagens', '*', { col: 'data' }); const lotes = useTabela('v_lotes_resumo'); const { config } = useAuth()
  const dados = evolucaoPeso(pes.data ?? [], lotes.data ?? [], {})
  const nomes = (lotes.data ?? []).map((l) => l.nome).filter((n) => dados.some((d) => d[n] != null))
  const cores = ['#25834B', '#E6B83F', '#0369a1', '#b45309', '#7c3aed', '#be123c']
  const topo = (
    <>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(lotes.data ?? []).filter((l) => l.status === 'em_andamento').map((l) => {
          const p = Number(l.ultimo_peso_medio ?? 0); const alvo = config.peso_alvo_kg
          return <div key={l.id} className="card"><div className="text-xs font-medium uppercase text-slate-500">{l.nome}</div>
            <div className="text-2xl font-bold text-brand-900">{p ? kg(p, 3) : 'Sem pesagem'}</div>
            <div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.min(100, (p / alvo) * 100)}%` }} /></div>
            <div className="mt-1 text-xs text-slate-500">{p >= alvo ? 'Peso planejado atingido' : `Faltam ${kg(alvo - p, 3)} para a meta de ${kg(alvo, 2)}`}</div></div>
        })}
      </div>
      {dados.length > 0 && <div className="card mb-3"><h3 className="mb-2 font-semibold text-brand-900">Evolução do peso médio (kg)</h3>
        <div className="h-64"><ResponsiveContainer><LineChart data={dados}><CartesianGrid stroke="#eceeed" vertical={false} /><XAxis dataKey="data" tickFormatter={dataBR} fontSize={12} /><YAxis fontSize={12} /><Tooltip labelFormatter={(l: any) => dataBR(String(l))} /><Legend />
          <ReferenceLine y={config.peso_alvo_kg} stroke="#E6B83F" strokeDasharray="5 5" label="Meta" />
          {nomes.map((n, i) => <Line key={n} dataKey={n} stroke={cores[i % cores.length]} strokeWidth={2} connectNulls dot />)}</LineChart></ResponsiveContainer></div></div>}
    </>)
  return <CrudPage cfg={{ ...pesagensCfg, topo }} />
}

export function SanidadePage() {
  const s = useTabela('sanidade', '*, lotes(nome)', { col: 'data_aplicacao' }); const { config } = useAuth(); const [mes, setMes] = useState(hoje().slice(0, 7))
  const eventos = (s.data ?? []).flatMap((r) => {
    const out: { data: string; txt: string; pend: boolean }[] = []
    if (!r.concluida) out.push({ data: r.data_aplicacao, txt: r.produto, pend: true })
    else if (r.proxima_aplicacao) out.push({ data: r.proxima_aplicacao, txt: r.produto, pend: true })
    if (r.concluida) out.push({ data: r.data_aplicacao, txt: r.produto, pend: false })
    return out
  })
  const [a, m] = mes.split('-').map(Number); const dias = new Date(a, m, 0).getDate(); const ini = new Date(a, m - 1, 1).getDay()
  const celulas = [...Array(ini).fill(null), ...Array.from({ length: dias }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)]
  const mudar = (n: number) => { const d = new Date(a, m - 1 + n, 1); setMes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  const topo = (
    <div className="card mb-3">
      <div className="mb-2 flex items-center justify-between"><button className="btn-ghost !py-1" onClick={() => mudar(-1)}>‹</button><h3 className="font-semibold capitalize text-brand-900">{new Date(a, m - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3><button className="btn-ghost !py-1" onClick={() => mudar(1)}>›</button></div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">{celulas.map((d, i) => {
        const ev = d ? eventos.filter((e) => e.data === d) : []; const atras = ev.some((e) => e.pend && e.data < hoje())
        return <div key={i} className={`min-h-12 rounded border p-1 text-left text-[10px] ${d === hoje() ? 'border-brand-600 bg-brand-50' : 'border-slate-100'}`}>
          <div className="text-xs font-semibold text-slate-600">{d?.slice(8)}</div>
          {ev.slice(0, 2).map((e, j) => <div key={j} className={`truncate rounded px-1 ${e.pend ? (atras ? 'bg-red-100 text-red-700' : 'bg-gold-100 text-gold-700') : 'bg-brand-100 text-brand-900'}`}>{e.txt}</div>)}
          {ev.length > 2 && <div className="text-slate-500">+{ev.length - 2}</div>}</div>
      })}</div>
      <p className="mt-2 text-xs text-slate-500">Verde = aplicado · Amarelo = previsto · Vermelho = atrasado. Alerta {config.dias_alerta_sanidade} dias antes.</p>
    </div>)
  return <CrudPage cfg={{ ...sanidadeCfg, topo }} />
}

export function EstoquePage() {
  const est = useTabela('v_estoque_produtos'); const mov = useTabela('estoque_movimentos', '*', { col: 'data' }); const { config } = useAuth(); const [prod, setProd] = useState(false)
  const inv = useInvalidar(); const cats = useCategorias('produto'); const [nome, setNome] = useState(''); const [cat, setCat] = useState('Frango inteiro'); const [err, setErr] = useState('')
  const hojeS = hoje(); const aVencer = (mov.data ?? []).filter((m) => m.data_validade && m.tipo === 'entrada' && m.data_validade <= addDias(hojeS, 7))
  const topo = (
    <>
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(est.data ?? []).map((p) => <Stat key={p.produto_id} label={p.nome} valor={`${num(p.quantidade)} un`} sub={`${kg(p.peso_kg, 1)} · ${p.categoria}`} tom={Number(p.quantidade) < config.limite_estoque_produto ? 'ruim' : 'bom'} />)}
      </div>
      {aVencer.length > 0 && <div className="mb-3"><Aviso>{aVencer.length} lote(s) de produto com validade vencida ou nos próximos 7 dias — confira as movimentações.</Aviso></div>}
      <div className="mb-3">{prod ? <form className="card flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const { error } = await supabase.from('produtos').insert({ nome, categoria: cat }); if (error) setErr(msgErro(error)); else { setNome(''); setProd(false); inv() } }}>
        <input required className="!w-56" placeholder="Nome do produto" value={nome} onChange={(e) => setNome(e.target.value)} /><select className="!w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((c) => <option key={c.value}>{c.label}</option>)}</select>
        <button className="btn-primary">Cadastrar produto</button>{err && <span className="text-sm text-red-600">{err}</span>}</form> : <button className="btn-ghost" onClick={() => setProd(true)}>+ Cadastrar outro produto</button>}</div>
    </>)
  return <CrudPage cfg={{ ...movimentosCfg, topo, titulo: 'Estoque de produtos', sub: 'Entradas vêm dos abates; saídas, das vendas. Vendas acima do estoque são bloqueadas.' }} />
}

export function VendasPage() {
  const { config } = useAuth()
  const cfg: CrudConfig = { ...vendasCfg, acoes: (r) => <button className="btn-icon text-slate-500 hover:bg-slate-100" aria-label="Comprovante" title="Gerar comprovante" onClick={() => import('../lib/relatorios').then((x) => x.comprovanteVenda(r, config))}><Printer size={18} /></button> }
  return <CrudPage cfg={cfg} />
}

// ---- Financeiro ----
const lancCfg = (cats: { value: string }[], anexar: (r: Row) => React.ReactNode): CrudConfig => ({
  tabela: 'lancamentos', titulo: 'Gestão financeira', botaoNovo: 'Registrar despesa / receita', modulo: 'financeiro',
  select: '*, lotes(nome), fornecedores(nome), clientes(nome)', ordem: { col: 'data' }, filtroLote: true, filtroData: 'data', acoes: anexar,
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'tipo', label: 'Tipo', render: (r) => <span className={r.tipo === 'receita' ? 'font-semibold text-brand-600' : 'font-semibold text-red-600'}>{r.tipo === 'receita' ? 'Receita' : 'Despesa'}</span> },
    { key: 'categoria', label: 'Categoria' }, { key: 'descricao', label: 'Descrição', render: (r) => <>{r.descricao ?? '—'}{r.origem && <span className="ml-1 text-xs text-slate-400">(auto)</span>}</> },
    { key: 'lote', label: 'Lote', render: (r) => r.lotes?.nome ?? '—' }, { key: 'valor', label: 'Valor', right: true, render: (r) => <b>{brl(r.valor)}</b> },
    { key: 'venc', label: 'Vencimento', render: (r) => dataBR(r.vencimento) },
    { key: 'pago', label: 'Situação', render: (r) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.pago ? 'bg-brand-100 text-brand-900' : 'bg-gold-100 text-gold-700'}`}>{r.pago ? 'Pago' : r.tipo === 'receita' ? 'A receber' : 'A pagar'}</span> }],
  campos: [
    { name: 'tipo', label: 'Tipo', tipo: 'select', required: true, padrao: 'despesa', opcoes: [{ value: 'despesa', label: 'Despesa' }, { value: 'receita', label: 'Receita' }] },
    { name: 'categoria', label: 'Categoria', tipo: 'select', required: true, opcoes: cats.map((c) => ({ value: c.value, label: c.value })) },
    { name: 'descricao', label: 'Descrição', tipo: 'text' }, { name: 'valor', label: 'Valor (R$)', tipo: 'number', min: 0, required: true },
    { name: 'data', label: 'Data', tipo: 'date', required: true }, { name: 'lote_id', label: 'Lote (para custo por lote)', tipo: 'select', lookup: 'lotes' },
    { name: 'fornecedor_id', label: 'Fornecedor', tipo: 'select', lookup: 'fornecedores' }, { name: 'cliente_id', label: 'Cliente', tipo: 'select', lookup: 'clientes' },
    { name: 'pago', label: 'Já pago/recebido', tipo: 'checkbox', padrao: true }, { name: 'vencimento', label: 'Vencimento', tipo: 'date', showIf: (v) => !v.pago },
  ],
  validar: (v) => (Number(v.valor) > 0 ? null : 'Valor deve ser maior que zero.'),
})

export function FinanceiroPage() {
  const lanc = useTabela('lancamentos', '*, fornecedores(nome)', { col: 'data' }); const inv = useInvalidar(); const [erro, setErro] = useState('')
  const desp = useCategorias('despesa'); const rec = useCategorias('receita'); const [ano, setAno] = useState(hoje().slice(0, 4))
  const rows = lanc.data ?? []
  const soma = (f: (r: Row) => boolean) => rows.filter(f).reduce((s, r) => s + Number(r.valor), 0)
  const receitas = soma((r) => r.tipo === 'receita'), despesas = soma((r) => r.tipo === 'despesa')
  const caixaIn = soma((r) => r.tipo === 'receita' && r.pago), caixaOut = soma((r) => r.tipo === 'despesa' && r.pago)
  const vendasPagas = soma((r) => r.tipo === 'receita' && r.categoria.startsWith('Venda'))
  const custoDireto = soma((r) => r.tipo === 'despesa' && ['Compra de pintinhos', 'Ração', 'Vacinas e medicamentos', 'Abate e processamento', 'Embalagens'].includes(r.categoria))
  const fluxo = Array.from({ length: 12 }, (_, i) => { const m = `${ano}-${String(i + 1).padStart(2, '0')}`
    const e = rows.filter((r) => r.pago && (r.data_pagamento ?? r.data).startsWith(m)); const ent = e.filter((r) => r.tipo === 'receita').reduce((s, r) => s + Number(r.valor), 0); const sai = e.filter((r) => r.tipo === 'despesa').reduce((s, r) => s + Number(r.valor), 0)
    return { mes: m.slice(5), entradas: ent, saidas: sai, saldo: ent - sai } })
  async function anexar(r: Row, f: File | null) {
    if (!f) return
    if (f.size > 10 * 1024 * 1024) return setErro('Arquivo maior que 10 MB.')
    const path = `${r.id}/${Date.now()}-${f.name.replace(/[^\w.\-]/g, '_')}`
    const up = await supabase.storage.from('comprovantes').upload(path, f)
    if (up.error) return setErro(msgErro(up.error))
    const { error } = await supabase.from('lancamentos').update({ anexo_path: path }).eq('id', r.id)
    if (error) setErro(msgErro(error)); else { setErro(''); inv() }
  }
  async function abrir(r: Row) { const { data, error } = await supabase.storage.from('comprovantes').createSignedUrl(r.anexo_path, 120); if (error) setErro(msgErro(error)); else window.open(data.signedUrl, '_blank') }
  async function baixar(r: Row) { const { error } = await supabase.from('lancamentos').update({ pago: !r.pago }).eq('id', r.id); if (error) setErro(msgErro(error)); else inv() }
  const acoes = (r: Row) => (<>
    <button className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-semibold text-brand-600 hover:bg-brand-50" onClick={() => baixar(r)}>{r.pago ? 'Reabrir' : 'Dar baixa'}</button>
    {r.anexo_path ? <button className="btn-icon text-brand-600" title="Ver comprovante" onClick={() => abrir(r)}><Paperclip size={18} /></button>
      : <label className="btn-icon cursor-pointer text-slate-500 hover:bg-slate-100" title="Anexar comprovante"><Paperclip size={18} /><input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => anexar(r, e.target.files?.[0] ?? null)} /></label>}</>)
  const topo = (
    <>
      {erro && <div className="mb-3"><Aviso tipo="erro">{erro}</Aviso></div>}
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total de receitas" valor={brl(receitas)} tom="bom" /><Stat label="Total de despesas" valor={brl(despesas)} tom="ruim" />
        <Stat label="Lucro bruto" valor={brl(vendasPagas - custoDireto)} sub="Vendas − custos diretos" tom={vendasPagas - custoDireto >= 0 ? 'bom' : 'ruim'} />
        <Stat label="Resultado operacional" valor={brl(receitas - despesas)} tom={receitas - despesas >= 0 ? 'bom' : 'ruim'} />
        <Stat label="A receber" valor={brl(soma((r) => r.tipo === 'receita' && !r.pago))} tom="ouro" /><Stat label="A pagar" valor={brl(soma((r) => r.tipo === 'despesa' && !r.pago))} tom="ouro" />
        <Stat label="Saldo de caixa" valor={brl(caixaIn - caixaOut)} sub="Recebido − pago" tom={caixaIn - caixaOut >= 0 ? 'bom' : 'ruim'} />
      </div>
      <div className="card mb-3"><div className="mb-2 flex items-center justify-between"><h3 className="font-semibold text-brand-900">Fluxo de caixa mensal</h3><input type="number" className="!w-24" value={ano} onChange={(e) => setAno(e.target.value)} /></div>
        <div className="h-56"><ResponsiveContainer><BarChart data={fluxo}><CartesianGrid stroke="#eceeed" vertical={false} /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Legend />
          <Bar maxBarSize={56} dataKey="entradas" fill="#25834B" name="Entradas" /><Bar maxBarSize={56} dataKey="saidas" fill="#dc2626" name="Saídas" /><Bar maxBarSize={56} dataKey="saldo" fill="#E6B83F" name="Saldo" /></BarChart></ResponsiveContainer></div></div>
    </>)
  return <CrudPage cfg={{ ...lancCfg([...desp, ...rec], acoes), topo }} />
}

export function CustosPage() {
  const q = useTabela('v_lotes_resumo', '*', { col: 'data_entrada' })
  if (q.isLoading) return <Carregando />
  const rows = q.data ?? []; const max = Math.max(1, ...rows.map((r) => Math.abs(Number(r.resultado))))
  return (
    <div>
      <PageHeader titulo="Custo de produção" sub="Custo real por lote: lançamentos vinculados ao lote + ração consumida (preço médio de compra)." />
      <div className="card mb-3 overflow-x-auto !p-0"><table className="w-full"><thead className="border-b bg-slate-50"><tr>{['Lote', 'Pintinhos', 'Ração', 'Custo total', 'Custo/ave', 'Custo/kg', 'Receita', 'Resultado', 'Margem'].map((h, i) => <th key={h} className={`th ${i ? '!text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y">{rows.map((r) => <tr key={r.id}><td className="td font-semibold">{r.nome}</td><td className="td text-right">{brl(r.valor_compra)}</td><td className="td text-right">{brl(r.custo_racao)}</td>
          <td className="td text-right font-semibold">{brl(r.custo_total)}</td><td className="td text-right">{r.custo_por_ave != null ? brl(r.custo_por_ave) : '—'}</td><td className="td text-right">{r.custo_por_kg != null ? brl(r.custo_por_kg) : '—'}</td>
          <td className="td text-right">{brl(r.receita)}</td><td className={`td text-right font-bold ${Number(r.resultado) < 0 ? 'text-red-600' : 'text-brand-600'}`}>{brl(r.resultado)}</td><td className="td text-right">{r.margem_pct != null ? pct(r.margem_pct) : '—'}</td></tr>)}</tbody></table></div>
      <div className="card"><h3 className="mb-3 font-semibold text-brand-900">Comparação de rentabilidade</h3>
        {rows.length === 0 ? <p className="text-slate-500">Cadastre lotes para comparar.</p> : rows.map((r) => <div key={r.id} className="mb-2"><div className="flex justify-between text-sm"><span>{r.nome}</span><b>{brl(r.resultado)}</b></div>
          <div className="h-3 rounded bg-slate-100"><div className={`h-3 rounded ${Number(r.resultado) < 0 ? 'bg-red-500' : 'bg-brand-600'}`} style={{ width: `${(Math.abs(Number(r.resultado)) / max) * 100}%` }} /></div></div>)}
        <p className="mt-3 text-xs text-slate-500">Dica: vincule energia, água, mão de obra, transporte e embalagens ao lote no Financeiro para refletir o custo real. Custo por kg usa o peso final dos abates.</p></div>
    </div>)
}
