import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from 'recharts'
import { useQuery } from '@tanstack/react-query'
import { buscar, opcoes } from '../lib/data'
import { evolucaoPeso, indicadores, racaoMensal, serieMensal, vendasMensais } from '../lib/calc'
import { brl, dataBR, hoje, kg, num, pct, primeiroDiaMes } from '../lib/format'
import { useAuth } from '../auth/AuthProvider'
import { carregarAlertas } from '../lib/alertas'
import { Aviso, Carregando, Modal, PageHeader, Secao, Stat } from '../components/ui'
import { chart } from '../lib/tokens'

const seguro = async (p: Promise<any[]>) => { try { return await p } catch { return [] } }
const Grafico = ({ titulo, children, vazio }: { titulo: string; children: React.ReactNode; vazio?: boolean }) => (
  <div className="card"><h3 className="mb-1 text-sm font-semibold text-ink sm:mb-2 sm:text-base">{titulo}</h3><div className="h-48 sm:h-60">{vazio ? <div className="grid h-full place-items-center text-sm text-slate-500">Sem dados no período.</div> : <ResponsiveContainer>{children as any}</ResponsiveContainer>}</div></div>)
const cores = chart.serie

export function Dashboard() {
  const { config, can } = useAuth()
  const [de, setDe] = useState(primeiroDiaMes()); const [ate, setAte] = useState(hoje()); const [lote, setLote] = useState(''); const [filtroAberto, setFiltroAberto] = useState(false)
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
  const filtros = (
    <>
      <input type="date" className="sm:!w-auto" value={de} onChange={(e) => setDe(e.target.value)} aria-label="De" /><input type="date" className="sm:!w-auto" value={ate} onChange={(e) => setAte(e.target.value)} aria-label="Até" />
      <select className="sm:!w-auto" value={lote} onChange={(e) => setLote(e.target.value)}><option value="">Todos os lotes</option>{opcoes(d.lotes).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </>)
  const resumoFiltro = `${dataBR(de)} a ${dataBR(ate)} · ${lote ? d.lotes.find((l) => l.id === lote)?.nome : 'todos os lotes'}`
  return (
    <div>
      <PageHeader titulo="Painel" sub={`${config.nome_granja} · visão geral da granja`}>
        <div className="hidden gap-2 sm:flex">{filtros}</div>
        <button className="btn-ghost w-full min-w-0 justify-between gap-3 sm:hidden" onClick={() => setFiltroAberto(true)}><span className="flex shrink-0 items-center gap-2"><SlidersHorizontal size={18} />Filtros</span><span className="min-w-0 truncate text-sm font-normal text-slate-500">{resumoFiltro}</span></button>
      </PageHeader>
      {filtroAberto && <Modal titulo="Filtros do painel" onClose={() => setFiltroAberto(false)}><div className="space-y-3">{filtros}<button className="btn-primary w-full" onClick={() => setFiltroAberto(false)}>Aplicar</button></div></Modal>}
      {semDados && <div className="mb-4"><Aviso>Nenhum lote cadastrado ainda. Comece em <Link className="font-semibold underline" to="/lotes?novo=1">Registrar compra de pintinhos</Link>. Todos os números abaixo são calculados a partir dos seus registros.</Aviso></div>}
      {(al.data?.length ?? 0) > 0 && <Link to="/alertas" className="mb-2.5 block sm:mb-4"><Aviso tipo="erro">{al.data!.filter((a) => a.nivel === 'critico').length} alerta(s) crítico(s) e {al.data!.length} no total — toque para ver.</Aviso></Link>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 [&>*:nth-child(3)]:col-span-2 sm:[&>*:nth-child(3)]:col-span-1">
        <Stat grande label="Aves vivas" valor={num(k.vivas)} tom="bom" sub={k.comprados ? `de ${num(k.comprados)} compradas` : undefined} />
        {fin ? <><Stat grande label={k.lucro >= 0 ? 'Lucro do período' : 'Prejuízo do período'} valor={brl(k.lucro)} tom={k.lucro >= 0 ? 'bom' : 'ruim'} sub={`Vendas ${brl(k.vendas)} − despesas ${brl(k.despesas)}`} />
          <Stat grande label="A receber" valor={brl(k.aReceber)} tom="ouro" sub={`A pagar: ${brl(k.aPagar)}`} /></>
          : <><Stat grande label="Prontas p/ comercializar" valor={num(k.prontas)} tom="ouro" sub={`Peso ≥ ${kg(config.peso_alvo_kg, 2)}`} /><Stat grande label="Peso médio" valor={k.pesoMedio ? kg(k.pesoMedio, 3) : '—'} /></>}
      </div>
      <Secao titulo="Rebanho">
        <Stat label="Pintinhos comprados" valor={num(k.comprados)} /><Stat label="Aves mortas" valor={num(k.mortas)} tom={k.mortas ? 'ruim' : 'neutro'} sub={k.comprados ? pct((100 * k.mortas) / k.comprados) : undefined} />
        <Stat label="Lotes em andamento" valor={num(k.lotesAndamento)} /><Stat label="Aves abatidas" valor={num(k.abatidas)} />
      </Secao>
      <Secao titulo="Produção e estoque" cols={fin ? 3 : 3}>
        {fin && <Stat label="Prontas p/ comercializar" valor={num(k.prontas)} tom="ouro" sub={`Peso ≥ ${kg(config.peso_alvo_kg, 2)}`} />}
        {fin && <Stat label="Peso médio" valor={k.pesoMedio ? kg(k.pesoMedio, 3) : '—'} />}
        <Stat label="Estoque de frangos" valor={`${num(k.estoque)} un`} />
      </Secao>
      {fin && <Secao titulo="Financeiro do período" cols={3}>
        <Stat label="Vendas" valor={brl(k.vendas)} tom="bom" /><Stat label="Despesas" valor={brl(k.despesas)} tom="ruim" /><Stat label="A pagar" valor={brl(k.aPagar)} tom="ouro" />
      </Secao>}
      <h2 className="mb-1.5 mt-6 text-base font-semibold text-ink sm:mb-2 sm:mt-9 sm:text-xl">Gráficos</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafico titulo="Evolução dos lotes (aves)" vazio={!lotesVis.length}><BarChart data={lotesVis.map((l) => ({ lote: l.nome, Vivas: l.vivas, Mortas: l.mortos, Abatidas: l.abatidas_encaminhadas }))}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="lote" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Legend />
          <Bar maxBarSize={56} dataKey="Vivas" stackId="a" fill={chart.verde} /><Bar maxBarSize={56} dataKey="Abatidas" stackId="a" fill={chart.ouro} /><Bar maxBarSize={56} dataKey="Mortas" stackId="a" fill={chart.vermelho} /></BarChart></Grafico>
        <Grafico titulo="Mortalidade por lote (%)" vazio={!lotesVis.length}><BarChart data={lotesVis.map((l) => ({ lote: l.nome, pct: Number(l.mortalidade_pct) }))}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="lote" fontSize={12} /><YAxis fontSize={12} unit="%" /><Tooltip formatter={(v: any) => `${v}%`} /><Bar maxBarSize={56} dataKey="pct" name="Mortalidade" fill={chart.vermelho} /></BarChart></Grafico>
        <Grafico titulo="Consumo de ração (kg/mês)" vazio={!racaoMensal(d.consumo, f).length}><BarChart data={racaoMensal(d.consumo, f)}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Bar maxBarSize={56} dataKey="kg" name="Ração (kg)" fill={chart.ouro} /></BarChart></Grafico>
        <Grafico titulo="Evolução do peso das aves (kg)" vazio={!peso.length}><LineChart data={peso}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="data" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Legend />{nomesPeso.map((n, i) => <Line key={n} dataKey={n} stroke={cores[i % cores.length]} strokeWidth={2} connectNulls />)}</LineChart></Grafico>
        {fin && <>
          <Grafico titulo="Vendas mensais" vazio={!vendasMensais(d.vendas, f).length}><BarChart data={vendasMensais(d.vendas, f)}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Bar maxBarSize={56} dataKey="total" name="Vendas" fill={chart.verde} /></BarChart></Grafico>
          <Grafico titulo="Receitas × despesas" vazio={!serie.length}><BarChart data={serie}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Legend /><Bar maxBarSize={56} dataKey="receitas" name="Receitas" fill={chart.verde} /><Bar maxBarSize={56} dataKey="despesas" name="Despesas" fill={chart.vermelho} /></BarChart></Grafico>
          <Grafico titulo="Resultado financeiro" vazio={!serie.length}><ComposedChart data={serie}><CartesianGrid stroke={chart.grade} vertical={false} /><XAxis dataKey="mes" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v: any) => brl(v)} /><Bar maxBarSize={56} dataKey="resultado" name="Resultado" fill={chart.ouro} /></ComposedChart></Grafico></>}
      </div>
    </div>)
}
