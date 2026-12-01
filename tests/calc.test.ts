import test from 'node:test'
import assert from 'node:assert/strict'
import { indicadores, serieMensal, gerarAlertas, evolucaoPeso, diasEntre } from '../src/lib/calc.ts'
import { DEFAULT_CONFIG } from '../src/lib/types.ts'

const cfg = { ...DEFAULT_CONFIG, peso_alvo_kg: 2.8 }
const lotes = [
  { id: 'a', nome: 'L1', status: 'em_andamento', comprados: 100, mortos: 6, vivas: 94, mortalidade_pct: 6, ultimo_peso_medio: 3, ultima_pesagem: '2026-11-10', aves_abatidas: 0, data_entrada: '2026-09-01', previsao_comercializacao: '2026-12-05' },
  { id: 'b', nome: 'L2', status: 'em_andamento', comprados: 50, mortos: 1, vivas: 49, mortalidade_pct: 2, ultimo_peso_medio: 1, ultima_pesagem: '2026-11-30', aves_abatidas: 0, data_entrada: '2026-11-01' },
  { id: 'c', nome: 'L0', status: 'encerrado', comprados: 80, mortos: 4, vivas: 0, mortalidade_pct: 5, ultimo_peso_medio: 2.9, aves_abatidas: 76, data_entrada: '2026-06-01' },
]
const lanc = [
  { tipo: 'receita', valor: 1000, data: '2026-12-02', pago: true, lote_id: 'a' },
  { tipo: 'receita', valor: 500, data: '2026-12-03', pago: false, vencimento: '2026-11-25', lote_id: 'a', descricao: 'Venda #9' },
  { tipo: 'despesa', valor: 300, data: '2026-12-04', pago: true, lote_id: 'b' },
  { tipo: 'despesa', valor: 200, data: '2026-11-04', pago: false, vencimento: '2026-12-03', lote_id: 'b', categoria: 'Energia' },
]

test('indicadores gerais', () => {
  const k = indicadores({ lotes, estoque: [{ quantidade: 12 }, { quantidade: 3 }], lanc, cfg }, { de: '2026-12-01', ate: '2026-12-31' })
  assert.equal(k.comprados, 230); assert.equal(k.vivas, 143); assert.equal(k.mortas, 11); assert.equal(k.lotesAndamento, 2)
  assert.equal(k.prontas, 94); assert.equal(k.abatidas, 76); assert.equal(k.estoque, 15)
  assert.equal(k.vendas, 1500); assert.equal(k.despesas, 300); assert.equal(k.lucro, 1200)
  assert.equal(k.aReceber, 500); assert.equal(k.aPagar, 200)
  assert.ok(Math.abs(k.pesoMedio! - (3 * 94 + 1 * 49) / 143) < 1e-9)
})
test('filtro por lote', () => {
  const k = indicadores({ lotes, estoque: [], lanc, cfg }, { lote: 'b' })
  assert.equal(k.comprados, 50); assert.equal(k.despesas, 500); assert.equal(k.vendas, 0)
})
test('série mensal', () => {
  const s = serieMensal(lanc, {})
  assert.deepEqual(s.map((x) => [x.mes, x.receitas, x.despesas, x.resultado]), [['2026-11', 0, 200, -200], ['2026-12', 1500, 300, 1200]])
})
test('evolução do peso por lote', () => {
  const e = evolucaoPeso([{ lote_id: 'a', data: '2026-11-01', peso_medio_kg: 1 }, { lote_id: 'b', data: '2026-11-01', peso_medio_kg: 0.5 }], lotes, {})
  assert.deepEqual(e, [{ data: '2026-11-01', L1: 1, L2: 0.5 }])
})
test('alertas', () => {
  const a = gerarAlertas({
    cfg, hoje: '2026-12-01', lotes,
    racaoSaldo: [{ tipo: 'Inicial', saldo_kg: 50 }, { tipo: 'Engorda', saldo_kg: 900 }],
    estoque: [{ nome: 'Frango inteiro', quantidade: 3 }],
    pesagens: [], lanc,
    sanidade: [
      { id: 's1', lote_id: 'a', produto: 'Newcastle', tipo: 'Vacina', concluida: true, data_aplicacao: '2026-11-01', proxima_aplicacao: '2026-11-28' },
      { id: 's2', lote_id: 'b', produto: 'Gumboro', tipo: 'Vacina', concluida: true, data_aplicacao: '2026-11-01', proxima_aplicacao: '2026-11-20' },
      { id: 's3', lote_id: 'b', produto: 'Gumboro', tipo: 'Vacina', concluida: true, data_aplicacao: '2026-11-20' },
    ],
    vendas: [{ pago: false, valor_total: 500 }],
  })
  const tipos = a.map((x) => x.tipo)
  assert.ok(tipos.includes('racao') && a.filter((x) => x.tipo === 'racao').length === 1)
  assert.ok(tipos.includes('produto')); assert.ok(tipos.includes('mortalidade'))
  assert.equal(a.filter((x) => x.tipo === 'sanidade').length, 1, 'vacina já repetida não gera alerta')
  assert.ok(a.some((x) => x.tipo === 'receber' && x.nivel === 'critico')); assert.ok(a.some((x) => x.tipo === 'pagar'))
  assert.ok(a.some((x) => x.tipo === 'pedidos')); assert.ok(a.some((x) => x.tipo === 'comercializacao'))
  assert.ok(a.some((x) => x.tipo === 'pesagem' && x.titulo.includes('L1')), 'L1 sem pesagem há 21 dias')
  assert.ok(!a.some((x) => x.tipo === 'pesagem' && x.titulo.includes('L2')))
  assert.equal(a[0].nivel, 'critico')
})
test('diasEntre', () => assert.equal(diasEntre('2026-11-30', '2026-12-02'), 2))
