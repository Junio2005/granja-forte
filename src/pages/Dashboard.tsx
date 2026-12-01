import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from 'recharts'
import { useQuery } from '@tanstack/react-query'
import { buscar, opcoes } from '../lib/data'
import { evolucaoPeso, indicadores, racaoMensal, serieMensal, vendasMensais } from '../lib/calc'
import { brl, hoje, kg, num, pct, primeiroDiaMes } from '../lib/format'
import { useAuth } from '../auth/AuthProvider'
import { carregarAlertas } from '../lib/alertas'
import { Aviso, Carregando, PageHeader, Stat } from '../components/ui'

const seguro = async (p: Promise<any[]>) => { try { return await p } catch { return [] } }
const Grafico = ({ titulo, children, vazio }: { titulo: string; children: React.ReactNode; vazio?: boolean }) => (
  <div className="card"><h3 className="mb-2 font-semibold text-brand-900">{titulo}</h3><div className="h-60">{vazio ? <div className="grid h-full place-items-center text-sm text-slate-500">Sem dados no período.</div> : <ResponsiveContainer>{children as any}</ResponsiveContainer>}</div></div>)
const cores = ['#25834B', '#E6B83F', '#0369a1', '#b45309', '#7c3aed', '#be123c']

export function Dashboard() {
  const { config, can } = useAuth()
  const [de, setDe] = useState(primeiroDiaMes()); const [ate, setAte] = useState(hoje()); const [lote, setLote] = useState('')
  const q = useQuery({
    queryKey: ['t', 'dashboard'], queryFn: async () => {
      const [lotes, estoque, lanc, vendas, consumo, pesagens] = await Promise.all([
        seguro(buscar('v_lotes_resumo', '*', { col: 'data_entrada' })), seguro(buscar('v_estoque_produtos')), seguro(buscar('lancamentos')),
        seguro(buscar('vendas')), seguro(buscar('racao_consumo')), seguro(buscar('pesagens', '*', { col: 'data', asc: true }))])
      return { lotes, estoque, lanc, vendas, consumo, pesagens }
    },
  })
  const al = useQuery({ queryKey: ['t', 'alertas'], queryFn: () => carregarAlertas(config) })
  if (q.isLoading) return <Carregando />
  const d = q.data!; const f = { de, ate, lote: lote || undefined }
  const k = indicadores({ lotes: d.lotes, estoque: d.estoque, lanc: d.lanc, cfg: config }, f)
  const lotesVis = d.lotes.filter((l) => !lote || l.id === lote)
  const fin = can('financeiro')
  const serie = serieMensal(d.lanc, f); const peso = evolucaoPeso(d.pesagens, d.lotes, f)
  const nomesPeso = lotesVis.map((l) => l.nome).filter((n) => peso.some((p) => p[n] != null))
  const semDados = d.lotes.length === 0
  return (
    <div>
      <PageHeader titulo="Painel" sub={`${config.nome_granja} · visão geral da granja`}>
        <input type="date" className="!w-auto" value={de} onChange={(e) => setDe(e.target.value)} aria-label="De" /><input type="date" className="!w-auto" value={ate} onChange={(e) => setAte(e.target.value)} aria-label="Até" />
        <select className="!w-auto" value={lote} onChange={(e) => setLote(e.target.value)}><option value="">Todos os lotes</option>{opcoes(d.lotes).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      </PageHeader>
      {semDados && <div className="mb-4"><Aviso>Nenhum lote cadastrado ainda. Comece em <Link className="font-semibold underline" to="/lotes?novo=1">Registrar compra de pintinhos</Link>. Todos os números abaixo são calculados a partir dos seus registros.</Aviso></div>}
      {(al.data?.length ?? 0) > 0 && <Link to="/alertas" className="mb-4 block"><Aviso tipo="erro">{al.data!.filter((a) => a.nivel === 'critico').length} alerta(s) crítico(s) e {al.data!.length} no total — toque para ver.</Aviso></Link>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pintinhos comprados" valor={num(k.comprados)} /><Stat label="Aves vivas" valor={num(k.vivas)} tom="bom" />
        <Stat label="Aves mortas" valor={num(k.mortas)} tom={k.mortas ? 'ruim' : 'neutro'} sub={k.comprados ? pct((100 * k.mortas) / k.comprados) : undefined} /><Stat label="Lotes em andamento" valor={num(k.lotesAndamento)} />
        <Stat label="Prontas p/ comercializar" valor={num(k.prontas)} tom="ouro" sub={`Peso ≥ ${kg(config.peso_alvo_kg, 2)}`} /><Stat label="Peso médio" valor={k.pesoMedio ? kg(k.pesoMedio, 3) : '—'} />
        <Stat label="Aves abatidas" valor={num(k.abatidas)} /><Stat label="Estoque de frangos" valor={`${num(k.estoque)} un`} />
        {fin && <><Stat label="Vendas no período" valor={brl(k.vendas)} tom="bom" /><Stat label="Despesas no período" valor={brl(k.despesas)} tom="ruim" />
          <Stat label={k.lucro >= 0 ? 'Lucro' : 'Prejuízo'} valor={brl(k.lucro)} tom={k.lucro >= 0 ? 'bom' : 'ruim'} /><div className="hidden lg:block" />
          <Stat label="A receber" valor={brl(k.aReceber)} tom="ouro" /><Stat label="A pagar" valor={brl(k.aPagar)} tom="ouro" /></>}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Grafico titulo="Evolução dos lotes (aves)" vazio={!lotesVis.length}><BarChart data={lotesVis.map((l) => ({ lote: l.nome, Vivas: l.vivas, Mortas: l.mortos, Abatidas: l.abatidas_encaminhadas }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="lote" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Legend />
          <Bar dataKey="Vivas" stackId="a" fill="#25834B" /><Bar dataKey="Abatidas" stackId="a" fill="#E6B83F" /><Bar dataKey="Mortas" stackId="a" fill="#dc2626" /></BarChart></Grafico>
        <Grafico titulo="Mortalidade por lote (%)" vazio={!lotesVis.length}><BarChart data={lotesVis.map((l) => ({ lote: l.nome, pct: Number(l.mortalidade_pct) }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="lote" fontSize={12} /><YAxis fontSize={12} unit="%" /><Tooltip formatter={(v: any) => `${v}%`} /><Bar dataKey="pct" name="Mortalidade" fill="#dc2626" /></BarChart></Grafico>
        <Grafico titulo="Consumo de ração (kg/mês)" vazio={!racaoMensal(d.consumo, f).length}><BarChart data={racaoMensal(d.consumo, f)}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Bar dataKey="kg" name="Ração (kg)" fill="#E6B83F" /></BarChart></Grafico>
        <Grafico titulo="Evolução do peso das aves (kg)" vazio={!peso.length}><LineChart data={peso}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Legend />{nomesPeso.map((n, i) => <Line key={n} dataKey={n} stroke={cores[i % cores.length]} strokeWidth={2} connectNulls />)}</LineChart></Grafico>
        {fin && <>
          <Grafico titulo="Vendas mensais" vazio={!vendasMensais(d.vendas, f).length}><BarChart data={vendasMensais(d.vendas, f)}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Bar dataKey="total" name="Vendas" fill="#25834B" /></BarChart></Grafico>
          <Grafico titulo="Receitas × despesas" vazio={!serie.length}><BarChart data={serie}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Legend /><Bar dataKey="receitas" name="Receitas" fill="#25834B" /><Bar dataKey="despesas" name="Despesas" fill="#dc2626" /></BarChart></Grafico>
          <Grafico titulo="Resultado financeiro" vazio={!serie.length}><ComposedChart data={serie}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Bar dataKey="resultado" name="Resultado" fill="#E6B83F" /></ComposedChart></Grafico></>}
      </div>
    </div>)
}
