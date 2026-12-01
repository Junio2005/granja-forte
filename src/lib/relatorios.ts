import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { brl, dataBR, kg, num, pct } from './format'
import { buscar } from './data'
import type { Config, Row } from './types'
import { rotuloForma } from '../modules/configs'

export interface Col { key: string; label: string; fmt?: (v: any, r: Row) => string }
export interface Relatorio { id: string; titulo: string; fonte: string; select?: string; dataCol?: string; loteCol?: string; colunas: Col[]; filtro?: (r: Row) => boolean; totais?: string[] }
const d = (v: any) => dataBR(v), m = (v: any) => brl(Number(v)), q = (v: any) => num(Number(v)), k = (v: any) => kg(Number(v), 2)
const n = (key: string) => (_: any, r: Row) => r[key]?.nome ?? '—'

export const RELATORIOS: Relatorio[] = [
  { id: 'producao', titulo: 'Produção por lote', fonte: 'v_lotes_resumo', dataCol: 'data_entrada', loteCol: 'id', totais: ['comprados', 'mortos', 'vivas', 'aves_abatidas', 'peso_produzido_kg'],
    colunas: [{ key: 'nome', label: 'Lote' }, { key: 'data_entrada', label: 'Entrada', fmt: d }, { key: 'comprados', label: 'Comprados', fmt: q }, { key: 'mortos', label: 'Mortas', fmt: q }, { key: 'vivas', label: 'Vivas', fmt: q }, { key: 'aves_abatidas', label: 'Abatidas', fmt: q }, { key: 'peso_produzido_kg', label: 'Peso produzido', fmt: k }, { key: 'ultimo_peso_medio', label: 'Peso médio', fmt: (v) => (v ? kg(Number(v), 3) : '—') }] },
  { id: 'compras', titulo: 'Compras de pintinhos', fonte: 'lotes', select: '*, fornecedores(nome)', dataCol: 'data_entrada', loteCol: 'id', totais: ['quantidade', 'valor_total'],
    colunas: [{ key: 'data_entrada', label: 'Data', fmt: d }, { key: 'nome', label: 'Lote' }, { key: 'f', label: 'Fornecedor', fmt: n('fornecedores') }, { key: 'quantidade', label: 'Quantidade', fmt: q }, { key: 'valor_unitario', label: 'Unitário', fmt: m }, { key: 'valor_total', label: 'Total', fmt: m }] },
  { id: 'mortalidade', titulo: 'Mortalidade', fonte: 'mortalidade', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id', totais: ['quantidade'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'quantidade', label: 'Mortas', fmt: q }, { key: 'causa', label: 'Causa' }, { key: 'observacoes', label: 'Obs.' }] },
  { id: 'racao', titulo: 'Consumo de ração', fonte: 'racao_consumo', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id', totais: ['quantidade_kg'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'tipo', label: 'Tipo' }, { key: 'quantidade_kg', label: 'Consumo', fmt: k }] },
  { id: 'peso', titulo: 'Evolução do peso', fonte: 'pesagens', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id',
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'aves_pesadas', label: 'Aves pesadas', fmt: q }, { key: 'peso_total_kg', label: 'Peso total', fmt: k }, { key: 'peso_medio_kg', label: 'Peso médio', fmt: (v) => kg(Number(v), 3) }] },
  { id: 'abates', titulo: 'Abates realizados', fonte: 'abates', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id', totais: ['aves_abatidas', 'perdas', 'peso_final_total_kg', 'custo_processamento'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'aves_abatidas', label: 'Abatidas', fmt: q }, { key: 'perdas', label: 'Perdas', fmt: q }, { key: 'peso_final_total_kg', label: 'Peso final', fmt: k }, { key: 'custo_processamento', label: 'Custo', fmt: m }, { key: 'inspecao_numero', label: 'Inspeção' }, { key: 'local_processamento', label: 'Local' }] },
  { id: 'estoque', titulo: 'Estoque', fonte: 'v_estoque_produtos',
    colunas: [{ key: 'nome', label: 'Produto' }, { key: 'categoria', label: 'Categoria' }, { key: 'quantidade', label: 'Quantidade', fmt: q }, { key: 'peso_kg', label: 'Peso', fmt: k }] },
  { id: 'vendas', titulo: 'Vendas', fonte: 'vendas', select: '*, clientes(nome)', dataCol: 'data', loteCol: 'lote_id', totais: ['quantidade', 'peso_total_kg', 'valor_total'],
    colunas: [{ key: 'numero', label: 'Nº', fmt: (v) => `#${v}` }, { key: 'data', label: 'Data', fmt: d }, { key: 'c', label: 'Cliente', fmt: (_, r) => r.clientes?.nome ?? 'Consumidor' }, { key: 'quantidade', label: 'Aves', fmt: q }, { key: 'peso_total_kg', label: 'Peso', fmt: k }, { key: 'valor_total', label: 'Total', fmt: m }, { key: 'forma_pagamento', label: 'Pagamento', fmt: rotuloForma }, { key: 'pago', label: 'Situação', fmt: (v) => (v ? 'Pago' : 'Pendente') }] },
  { id: 'clientes', titulo: 'Clientes', fonte: 'v_clientes_resumo', totais: ['total_comprado', 'valor_pendente'],
    colunas: [{ key: 'nome', label: 'Cliente' }, { key: 'telefone', label: 'Telefone' }, { key: 'pedidos', label: 'Pedidos', fmt: q }, { key: 'total_comprado', label: 'Total comprado', fmt: m }, { key: 'valor_pendente', label: 'Pendente', fmt: m }] },
  { id: 'despesas', titulo: 'Despesas', fonte: 'lancamentos', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id', filtro: (r) => r.tipo === 'despesa', totais: ['valor'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'categoria', label: 'Categoria' }, { key: 'descricao', label: 'Descrição' }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'valor', label: 'Valor', fmt: m }, { key: 'pago', label: 'Situação', fmt: (v) => (v ? 'Pago' : 'A pagar') }] },
  { id: 'receitas', titulo: 'Receitas', fonte: 'lancamentos', select: '*, lotes(nome)', dataCol: 'data', loteCol: 'lote_id', filtro: (r) => r.tipo === 'receita', totais: ['valor'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'categoria', label: 'Categoria' }, { key: 'descricao', label: 'Descrição' }, { key: 'l', label: 'Lote', fmt: n('lotes') }, { key: 'valor', label: 'Valor', fmt: m }, { key: 'pago', label: 'Situação', fmt: (v) => (v ? 'Recebido' : 'A receber') }] },
  { id: 'lucro', titulo: 'Lucro por lote', fonte: 'v_lotes_resumo', dataCol: 'data_entrada', loteCol: 'id', totais: ['custo_total', 'receita', 'resultado'],
    colunas: [{ key: 'nome', label: 'Lote' }, { key: 'custo_total', label: 'Custo total', fmt: m }, { key: 'custo_por_ave', label: 'Custo/ave', fmt: (v) => (v != null ? brl(Number(v)) : '—') }, { key: 'custo_por_kg', label: 'Custo/kg', fmt: (v) => (v != null ? brl(Number(v)) : '—') }, { key: 'receita', label: 'Receita', fmt: m }, { key: 'resultado', label: 'Resultado', fmt: m }, { key: 'margem_pct', label: 'Margem', fmt: (v) => (v != null ? pct(Number(v)) : '—') }] },
  { id: 'geral', titulo: 'Resultado geral da granja', fonte: 'lancamentos', dataCol: 'data', filtro: () => true, totais: ['valor'],
    colunas: [{ key: 'data', label: 'Data', fmt: d }, { key: 'tipo', label: 'Tipo', fmt: (v) => (v === 'receita' ? 'Receita' : 'Despesa') }, { key: 'categoria', label: 'Categoria' }, { key: 'descricao', label: 'Descrição' }, { key: 'valor', label: 'Valor', fmt: (v, r) => (r.tipo === 'despesa' ? '-' : '') + brl(Number(v)) }] },
]

export async function gerar(r: Relatorio, f: { de?: string; ate?: string; lote?: string }): Promise<Row[]> {
  const rows = await buscar(r.fonte, r.select ?? '*', r.dataCol ? { col: r.dataCol, asc: true } : undefined, (qy) => {
    if (r.dataCol && f.de) qy = qy.gte(r.dataCol, f.de)
    if (r.dataCol && f.ate) qy = qy.lte(r.dataCol, f.ate)
    if (r.loteCol && f.lote) qy = qy.eq(r.loteCol, f.lote)
    return qy
  })
  return r.filtro ? rows.filter(r.filtro) : rows
}
export const linhas = (r: Relatorio, rows: Row[]) => rows.map((x) => r.colunas.map((c) => (c.fmt ? c.fmt(x[c.key], x) : String(x[c.key] ?? '—'))))
export function totalLinha(r: Relatorio, rows: Row[]) {
  if (!r.totais?.length) return null
  return r.colunas.map((c, i) => (i === 0 ? 'TOTAL' : r.totais!.includes(c.key) ? (c.fmt ?? String)(rows.reduce((s, x) => s + Number(x[c.key] ?? 0), 0), {}) : ''))
}
export function exportarExcel(r: Relatorio, rows: Row[], cfg: Config) {
  const aoa = [[cfg.nome_granja], [r.titulo], [], r.colunas.map((c) => c.label), ...linhas(r, rows)]
  const t = totalLinha(r, rows); if (t) aoa.push(t)
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = r.colunas.map(() => ({ wch: 18 }))
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, r.titulo.slice(0, 31))
  XLSX.writeFile(wb, `${r.id}-${new Date().toISOString().slice(0, 10)}.xlsx`)
}
export function exportarPdf(r: Relatorio, rows: Row[], cfg: Config, periodo: string) {
  const doc = new jsPDF({ orientation: r.colunas.length > 6 ? 'landscape' : 'portrait' })
  doc.setFillColor(23, 77, 50); doc.rect(0, 0, doc.internal.pageSize.getWidth(), 22, 'F')
  doc.setTextColor(255); doc.setFontSize(16); doc.text(cfg.nome_granja, 14, 11); doc.setFontSize(9); doc.setTextColor(230, 184, 63); doc.text(cfg.subtitulo, 14, 17)
  doc.setTextColor(23, 77, 50); doc.setFontSize(14); doc.text(r.titulo, 14, 32); doc.setFontSize(9); doc.setTextColor(100)
  doc.text(`${periodo} · emitido em ${dataBR(new Date().toISOString())}`, 14, 38)
  const t = totalLinha(r, rows)
  autoTable(doc, { startY: 42, head: [r.colunas.map((c) => c.label)], body: linhas(r, rows), foot: t ? [t] : undefined, headStyles: { fillColor: [37, 131, 75] }, footStyles: { fillColor: [230, 184, 63], textColor: [23, 77, 50] }, styles: { fontSize: 8 } })
  doc.save(`${r.id}-${new Date().toISOString().slice(0, 10)}.pdf`)
}

export function comprovanteVenda(v: Row, cfg: Config) {
  const doc = new jsPDF({ format: [100, 180] }); const W = 100
  doc.setFillColor(23, 77, 50); doc.rect(0, 0, W, 20, 'F'); doc.setTextColor(255); doc.setFontSize(13); doc.text(cfg.nome_granja, W / 2, 9, { align: 'center' })
  doc.setFontSize(8); doc.setTextColor(230, 184, 63); doc.text(cfg.subtitulo, W / 2, 15, { align: 'center' })
  doc.setTextColor(40); doc.setFontSize(8)
  const topo = [cfg.razao_social, cfg.cnpj && `CNPJ ${cfg.cnpj}`, cfg.endereco, cfg.telefone].filter(Boolean) as string[]
  let y = 26; topo.forEach((t) => { doc.text(t, W / 2, y, { align: 'center' }); y += 4 })
  doc.setFontSize(11); doc.text(`COMPROVANTE DE VENDA #${v.numero}`, W / 2, y + 4, { align: 'center' }); y += 11; doc.setFontSize(8)
  const li = (a: string, b: string) => { doc.text(a, 8, y); doc.text(b, W - 8, y, { align: 'right' }); y += 5 }
  li('Data', dataBR(v.data)); li('Cliente', v.clientes?.nome ?? 'Consumidor'); if (v.clientes?.documento) li('CPF/CNPJ', v.clientes.documento)
  li('Produto', v.produtos?.nome ?? ''); li('Quantidade', `${v.quantidade} un`); li('Peso total', kg(Number(v.peso_total_kg), 3))
  li(v.cobranca === 'kg' ? 'Preço por kg' : 'Preço por unidade', brl(Number(v.preco))); if (Number(v.desconto) > 0) li('Desconto', '- ' + brl(Number(v.desconto)))
  y += 2; doc.setFontSize(12); li('TOTAL', brl(Number(v.valor_total))); doc.setFontSize(8)
  li('Pagamento', rotuloForma(v.forma_pagamento)); li('Situação', v.pago ? 'PAGO' : `PENDENTE${v.vencimento ? ' (venc. ' + dataBR(v.vencimento) + ')' : ''}`); li('Entrega', v.entrega === 'entrega' ? 'Entrega' : 'Retirada')
  y += 6; doc.setTextColor(120); doc.text('Documento sem valor fiscal. Obrigado pela preferência!', W / 2, y, { align: 'center' })
  doc.save(`comprovante-venda-${v.numero}.pdf`)
}
