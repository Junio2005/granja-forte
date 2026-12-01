// Cálculos puros do painel e dos alertas (testáveis sem navegador/banco).
import type { Config, Row } from './types.ts'

const soma = (rows: Row[], k: string) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0)
export const mesDe = (iso: string) => iso.slice(0, 7)
export const addDias = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000)

export interface Filtro { de?: string; ate?: string; lote?: string }
export const noPeriodo = (data: string, f: Filtro) => (!f.de || data >= f.de) && (!f.ate || data <= f.ate)

export function indicadores(d: { lotes: Row[]; estoque: Row[]; lanc: Row[]; cfg: Config }, f: Filtro) {
  const lotes = d.lotes.filter((l) => !f.lote || l.id === f.lote)
  const emAndamento = lotes.filter((l) => l.status === 'em_andamento')
  const lanc = d.lanc.filter((l) => (!f.lote || l.lote_id === f.lote))
  const noPer = lanc.filter((l) => noPeriodo(l.data, f))
  const receitas = soma(noPer.filter((l) => l.tipo === 'receita'), 'valor')
  const despesas = soma(noPer.filter((l) => l.tipo === 'despesa'), 'valor')
  const vivasAtivas = emAndamento.reduce((s, l) => s + l.vivas, 0)
  const comPeso = emAndamento.filter((l) => l.ultimo_peso_medio != null && l.vivas > 0)
  const vivasComPeso = comPeso.reduce((s, l) => s + l.vivas, 0)
  return {
    comprados: soma(lotes, 'comprados'),
    vivas: soma(emAndamento, 'vivas'),
    mortas: soma(lotes, 'mortos'),
    lotesAndamento: emAndamento.length,
    prontas: emAndamento.filter((l) => l.ultimo_peso_medio != null && Number(l.ultimo_peso_medio) >= d.cfg.peso_alvo_kg).reduce((s, l) => s + l.vivas, 0),
    pesoMedio: vivasComPeso ? comPeso.reduce((s, l) => s + Number(l.ultimo_peso_medio) * l.vivas, 0) / vivasComPeso : null,
    abatidas: soma(lotes, 'aves_abatidas'),
    estoque: soma(d.estoque, 'quantidade'),
    vendas: receitas, despesas, lucro: receitas - despesas,
    aReceber: soma(lanc.filter((l) => l.tipo === 'receita' && !l.pago), 'valor'),
    aPagar: soma(lanc.filter((l) => l.tipo === 'despesa' && !l.pago), 'valor'),
    vivasAtivas,
  }
}

export function serieMensal(lanc: Row[], f: Filtro) {
  const m = new Map<string, { mes: string; receitas: number; despesas: number; resultado: number }>()
  for (const l of lanc) {
    if (f.lote && l.lote_id !== f.lote) continue
    if (!noPeriodo(l.data, f)) continue
    const k = mesDe(l.data); const o = m.get(k) ?? { mes: k, receitas: 0, despesas: 0, resultado: 0 }
    if (l.tipo === 'receita') o.receitas += Number(l.valor); else o.despesas += Number(l.valor)
    o.resultado = o.receitas - o.despesas; m.set(k, o)
  }
  return [...m.values()].sort((a, b) => a.mes.localeCompare(b.mes))
}

export function vendasMensais(vendas: Row[], f: Filtro) {
  const m = new Map<string, number>()
  for (const v of vendas) {
    if ((f.lote && v.lote_id !== f.lote) || !noPeriodo(v.data, f)) continue
    m.set(mesDe(v.data), (m.get(mesDe(v.data)) ?? 0) + Number(v.valor_total))
  }
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([mes, total]) => ({ mes, total }))
}

export function racaoMensal(consumo: Row[], f: Filtro) {
  const m = new Map<string, number>()
  for (const c of consumo) {
    if ((f.lote && c.lote_id !== f.lote) || !noPeriodo(c.data, f)) continue
    m.set(mesDe(c.data), (m.get(mesDe(c.data)) ?? 0) + Number(c.quantidade_kg))
  }
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([mes, kg]) => ({ mes, kg }))
}

/** Evolução do peso médio: uma linha por data, uma coluna por lote. */
export function evolucaoPeso(pesagens: Row[], lotes: Row[], f: Filtro) {
  const nome = new Map(lotes.map((l) => [l.id, l.nome]))
  const porData = new Map<string, Row>()
  for (const p of pesagens) {
    if ((f.lote && p.lote_id !== f.lote) || !noPeriodo(p.data, f)) continue
    const o = porData.get(p.data) ?? { data: p.data }; o[nome.get(p.lote_id) ?? p.lote_id] = Number(p.peso_medio_kg); porData.set(p.data, o)
  }
  return [...porData.values()].sort((a, b) => a.data.localeCompare(b.data))
}

export type Alerta = { tipo: string; nivel: 'critico' | 'atencao' | 'info'; titulo: string; detalhe: string; rota: string }

export function gerarAlertas(d: {
  cfg: Config; hoje: string; lotes: Row[]; racaoSaldo: Row[]; estoque: Row[]; pesagens: Row[]; sanidade: Row[]; lanc: Row[]; vendas: Row[]
}): Alerta[] {
  const { cfg, hoje } = d; const out: Alerta[] = []
  const ativos = d.lotes.filter((l) => l.status === 'em_andamento')

  for (const r of d.racaoSaldo) if (Number(r.saldo_kg) < cfg.limite_estoque_racao_kg)
    out.push({ tipo: 'racao', nivel: Number(r.saldo_kg) <= 0 ? 'critico' : 'atencao', titulo: `Estoque baixo de ração ${r.tipo}`, detalhe: `Saldo de ${Number(r.saldo_kg).toFixed(1)} kg (limite ${cfg.limite_estoque_racao_kg} kg)`, rota: '/racao' })

  for (const p of d.estoque) if (Number(p.quantidade) < cfg.limite_estoque_produto && Number(p.quantidade) >= 0 && p.tem_movimento !== false)
    out.push({ tipo: 'produto', nivel: Number(p.quantidade) === 0 ? 'critico' : 'atencao', titulo: `Estoque baixo: ${p.nome}`, detalhe: `${Number(p.quantidade)} un disponíveis (limite ${cfg.limite_estoque_produto})`, rota: '/estoque' })

  for (const l of ativos) if (Number(l.mortalidade_pct) > cfg.limite_mortalidade_pct)
    out.push({ tipo: 'mortalidade', nivel: 'critico', titulo: `Mortalidade acima do limite — ${l.nome}`, detalhe: `${Number(l.mortalidade_pct).toFixed(2)}% (limite ${cfg.limite_mortalidade_pct}%)`, rota: '/mortalidade' })

  for (const l of ativos) {
    const ult = l.ultima_pesagem as string | null
    const dias = ult ? diasEntre(ult, hoje) : diasEntre(l.data_entrada, hoje)
    if (dias >= cfg.dias_alerta_pesagem && l.vivas > 0)
      out.push({ tipo: 'pesagem', nivel: 'atencao', titulo: `Pesagem pendente — ${l.nome}`, detalhe: ult ? `Última pesagem há ${dias} dias` : `Nenhuma pesagem desde a entrada (${dias} dias)`, rota: '/pesagem' })
  }

  const limiteSan = addDias(hoje, cfg.dias_alerta_sanidade)
  for (const s of d.sanidade) {
    let data: string | null = null
    if (!s.concluida) data = s.data_aplicacao
    else if (s.proxima_aplicacao && !d.sanidade.some((o) => o.id !== s.id && o.lote_id === s.lote_id && o.produto === s.produto && o.concluida && o.data_aplicacao > s.data_aplicacao)) data = s.proxima_aplicacao
    if (data && data <= limiteSan)
      out.push({ tipo: 'sanidade', nivel: data < hoje ? 'critico' : 'atencao', titulo: `${data < hoje ? 'Procedimento atrasado' : 'Procedimento próximo'}: ${s.produto}`, detalhe: `${s.tipo} previsto para ${data.split('-').reverse().join('/')}${s.lote_nome ? ' — ' + s.lote_nome : ''}`, rota: '/sanidade' })
  }

  const limFin = addDias(hoje, 7)
  for (const l of d.lanc) if (!l.pago && l.vencimento && l.vencimento <= limFin)
    out.push({ tipo: l.tipo === 'despesa' ? 'pagar' : 'receber', nivel: l.vencimento < hoje ? 'critico' : 'atencao', titulo: `${l.tipo === 'despesa' ? 'Conta a pagar' : 'Conta a receber'}${l.vencimento < hoje ? ' vencida' : ''}`, detalhe: `${l.descricao ?? l.categoria} — R$ ${Number(l.valor).toFixed(2)} (venc. ${l.vencimento.split('-').reverse().join('/')})`, rota: '/financeiro' })

  const pend = d.vendas.filter((v) => !v.pago)
  if (pend.length) out.push({ tipo: 'pedidos', nivel: 'info', titulo: `${pend.length} pedido(s) com pagamento pendente`, detalhe: `Total de R$ ${soma(pend, 'valor_total').toFixed(2)}`, rota: '/vendas' })

  const limCom = addDias(hoje, cfg.dias_alerta_comercializacao)
  for (const l of ativos) if (l.previsao_comercializacao && l.previsao_comercializacao <= limCom && l.vivas > 0)
    out.push({ tipo: 'comercializacao', nivel: 'info', titulo: `Lote próximo da comercialização — ${l.nome}`, detalhe: `Previsão ${l.previsao_comercializacao.split('-').reverse().join('/')}`, rota: '/lotes' })

  const ordem = { critico: 0, atencao: 1, info: 2 }
  return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel])
}
