import { useEffect, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { opcoes, useTabela } from '../lib/data'
import { RELATORIOS, exportarExcel, exportarPdf, gerar, linhas, totalLinha } from '../lib/relatorios'
import { dataBR, hoje, primeiroDiaMes } from '../lib/format'
import { msgErro } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { Aviso, Carregando, Label, PageHeader, Vazio } from '../components/ui'
import type { Row } from '../lib/types'

export function RelatoriosPage() {
  const { config } = useAuth(); const lotes = useTabela('lotes', '*', { col: 'data_entrada' })
  const [id, setId] = useState(RELATORIOS[0].id); const [de, setDe] = useState(primeiroDiaMes()); const [ate, setAte] = useState(hoje()); const [lote, setLote] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null); const [erro, setErro] = useState('')
  const rel = RELATORIOS.find((r) => r.id === id)!
  useEffect(() => { let vivo = true; setRows(null); setErro(''); gerar(rel, { de, ate, lote }).then((r) => vivo && setRows(r)).catch((e) => vivo && setErro(msgErro(e))); return () => { vivo = false } }, [id, de, ate, lote])
  const periodo = rel.dataCol ? `Período: ${dataBR(de)} a ${dataBR(ate)}${lote ? ' · lote ' + lotes.data?.find((l) => l.id === lote)?.nome : ''}` : 'Posição atual'
  const t = rows && totalLinha(rel, rows)
  return (
    <div><PageHeader titulo="Relatórios gerenciais" sub="Selecione o relatório, filtre e exporte em PDF ou Excel.">
      <button className="btn-ghost" disabled={!rows?.length} onClick={() => exportarExcel(rel, rows!, config)}><FileSpreadsheet size={18} />Excel</button>
      <button className="btn-primary" disabled={!rows?.length} onClick={() => exportarPdf(rel, rows!, config, periodo)}><Download size={18} />PDF</button></PageHeader>
      <div className="card mb-3 grid gap-3 sm:grid-cols-4">
        <Label label="Relatório"><select value={id} onChange={(e) => setId(e.target.value)}>{RELATORIOS.map((r) => <option key={r.id} value={r.id}>{r.titulo}</option>)}</select></Label>
        <Label label="De"><input type="date" value={de} disabled={!rel.dataCol} onChange={(e) => setDe(e.target.value)} /></Label>
        <Label label="Até"><input type="date" value={ate} disabled={!rel.dataCol} onChange={(e) => setAte(e.target.value)} /></Label>
        <Label label="Lote"><select value={lote} disabled={!rel.loteCol} onChange={(e) => setLote(e.target.value)}><option value="">Todos</option>{opcoes(lotes.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Label>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="card overflow-x-auto !p-0">{!rows ? <Carregando /> : !rows.length ? <Vazio texto="Sem dados para os filtros escolhidos." /> :
        <table className="w-full"><thead className="border-b bg-slate-50"><tr>{rel.colunas.map((c) => <th key={c.key} className="th">{c.label}</th>)}</tr></thead>
          <tbody className="divide-y">{linhas(rel, rows).map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className="td">{c}</td>)}</tr>)}</tbody>
          {t && <tfoot className="border-t bg-gold-100 font-bold"><tr>{t.map((c, j) => <td key={j} className="td">{c}</td>)}</tr></tfoot>}</table>}</div>
    </div>)
}

