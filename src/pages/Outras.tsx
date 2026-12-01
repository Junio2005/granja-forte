import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { carregarAlertas } from '../lib/alertas'
import { buscar, opcoes, useInvalidar, useTabela } from '../lib/data'
import { supabase, msgErro } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { Aviso, Carregando, Label, PageHeader, Vazio } from '../components/ui'
import type { Row } from '../lib/types'

export function AlertasPage() {
  const { config } = useAuth(); const q = useQuery({ queryKey: ['t', 'alertas'], queryFn: () => carregarAlertas(config) })
  if (q.isLoading) return <Carregando />
  const cor = { critico: 'border-l-red-500 bg-red-50', atencao: 'border-l-gold bg-gold-100', info: 'border-l-sky-500 bg-sky-50' }
  return (
    <div><PageHeader titulo="Central de alertas" sub="Limites e antecedências são configuráveis em Configurações." />
      {!q.data?.length ? <div className="card"><Vazio texto="Tudo em ordem. Nenhum alerta no momento." /></div> :
        <div className="space-y-2">{q.data.map((a, i) => <Link key={i} to={a.rota} className={`block rounded-lg border-l-4 p-3 ${cor[a.nivel]}`}><div className="font-semibold text-slate-800">{a.titulo}</div><div className="text-sm text-slate-600">{a.detalhe}</div></Link>)}</div>}
    </div>)
}

export function HistoricoPage() {
  const q = useQuery({ queryKey: ['t', 'audit'], queryFn: () => buscar('audit_log', '*', { col: 'created_at' }) }); const [sel, setSel] = useState<Row | null>(null)
  if (q.isLoading) return <Carregando />
  return (
    <div><PageHeader titulo="Histórico de alterações" sub="Quem fez cada operação (últimos 5.000 eventos)." />
      <div className="card overflow-x-auto !p-0"><table className="w-full"><thead className="border-b bg-slate-50"><tr>{['Quando', 'Usuário', 'Ação', 'Tabela', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{(q.data ?? []).map((r) => <tr key={r.id}><td className="td">{new Date(r.created_at).toLocaleString('pt-BR')}</td><td className="td">{r.user_nome ?? 'sistema'}</td><td className="td">{r.acao}</td><td className="td">{r.tabela}</td>
          <td className="td"><button className="text-brand-600 underline" onClick={() => setSel(sel?.id === r.id ? null : r)}>detalhes</button></td></tr>)}</tbody></table></div>
      {sel && <pre className="card mt-3 max-h-80 overflow-auto text-xs">{JSON.stringify({ antes: sel.antes, depois: sel.depois }, null, 2)}</pre>}
    </div>)
}

const MODULOS = [['lotes', 'Lotes'], ['mortalidade', 'Mortalidade'], ['racao', 'Ração'], ['pesagem', 'Pesagem'], ['sanidade', 'Sanidade'], ['abate', 'Abate'], ['estoque', 'Estoque'], ['clientes', 'Clientes'], ['vendas', 'Vendas'], ['fornecedores', 'Fornecedores'], ['financeiro', 'Financeiro e custos'], ['relatorios', 'Relatórios']]
export function UsuariosPage() {
  const q = useTabela('profiles', '*', { col: 'created_at' }); const inv = useInvalidar(); const { profile } = useAuth(); const [erro, setErro] = useState('')
  async function salvar(id: string, patch: Row) { const { error } = await supabase.from('profiles').update(patch).eq('id', id); if (error) setErro(msgErro(error)); else { setErro(''); inv() } }
  if (q.isLoading) return <Carregando />
  return (
    <div><PageHeader titulo="Usuários e permissões" sub="Novos cadastros ficam pendentes até você liberar. Administrador e gerente acessam tudo; funcionário só os módulos marcados." />
      {erro && <div className="mb-3"><Aviso tipo="erro">{erro}</Aviso></div>}
      <div className="space-y-3">{(q.data ?? []).map((u) => (
        <div key={u.id} className="card"><div className="flex flex-wrap items-center gap-3">
          <div className="min-w-48 flex-1"><div className="font-semibold">{u.nome}</div><div className="text-sm text-slate-500">{u.email}</div></div>
          <select className="!w-auto" value={u.role} disabled={u.id === profile?.id} onChange={(e) => salvar(u.id, { role: e.target.value })}><option value="administrador">Administrador</option><option value="gerente">Gerente</option><option value="funcionario">Funcionário</option></select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={u.ativo} disabled={u.id === profile?.id} onChange={(e) => salvar(u.id, { ativo: e.target.checked })} />Ativo</label></div>
          {u.role === 'funcionario' && <div className="mt-3 flex flex-wrap gap-2">{MODULOS.map(([m, rot]) => { const on = u.modulos.includes(m)
            return <button key={m} onClick={() => salvar(u.id, { modulos: on ? u.modulos.filter((x: string) => x !== m) : [...u.modulos, m] })} className={`rounded-full px-3 py-1 text-xs font-semibold ${on ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{rot}</button> })}</div>}
        </div>))}</div>
    </div>)
}

export function ConfiguracoesPage() {
  const { config } = useAuth(); const inv = useInvalidar(); const [v, setV] = useState<Row>({ ...config }); const [msg, setMsg] = useState<{ t: 'ok' | 'erro'; m: string } | null>(null)
  const cats = useTabela('categorias', '*', { col: 'nome', asc: true }); const [novaCat, setNovaCat] = useState({ tipo: 'despesa', nome: '' })
  const set = (k: string, x: any) => setV((o) => ({ ...o, [k]: x })); const ctx = useAuth()
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); const { logo_url, nome_granja, subtitulo, razao_social, cnpj, endereco, telefone, email, limite_mortalidade_pct, limite_estoque_racao_kg, limite_estoque_produto, dias_alerta_sanidade, dias_alerta_pesagem, dias_alerta_comercializacao, peso_alvo_kg, idade_alvo_dias } = v
    const { error } = await supabase.from('configuracoes').update({ logo_url, nome_granja, subtitulo, razao_social, cnpj, endereco, telefone, email, limite_mortalidade_pct: Number(limite_mortalidade_pct), limite_estoque_racao_kg: Number(limite_estoque_racao_kg), limite_estoque_produto: Number(limite_estoque_produto), dias_alerta_sanidade: Number(dias_alerta_sanidade), dias_alerta_pesagem: Number(dias_alerta_pesagem), dias_alerta_comercializacao: Number(dias_alerta_comercializacao), peso_alvo_kg: Number(peso_alvo_kg), idade_alvo_dias: Number(idade_alvo_dias), updated_at: new Date().toISOString() }).eq('id', 1)
    if (error) setMsg({ t: 'erro', m: msgErro(error) }); else { setMsg({ t: 'ok', m: 'Configurações salvas.' }); inv(); window.location.reload() }
  }
  async function logo(f: File | null) {
    if (!f) return; if (f.size > 2 * 1024 * 1024) return setMsg({ t: 'erro', m: 'Logotipo maior que 2 MB.' })
    const path = `logo-${Date.now()}.${f.name.split('.').pop()}`; const up = await supabase.storage.from('logo').upload(path, f)
    if (up.error) return setMsg({ t: 'erro', m: msgErro(up.error) }); set('logo_url', supabase.storage.from('logo').getPublicUrl(path).data.publicUrl)
  }
  async function addCat() { if (!novaCat.nome.trim()) return; const { error } = await supabase.from('categorias').insert(novaCat); if (error) setMsg({ t: 'erro', m: msgErro(error) }); else { setNovaCat({ ...novaCat, nome: '' }); inv() } }
  const N = (k: string, label: string, hint?: string) => <Label label={label} hint={hint}><input type="number" step="any" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></Label>
  const T = (k: string, label: string) => <Label label={label}><input value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></Label>
  const tipos = [['despesa', 'Categorias de despesas'], ['receita', 'Categorias de receitas'], ['produto', 'Tipos de produtos'], ['racao', 'Tipos de ração'], ['causa_morte', 'Causas de mortalidade'], ['sanidade', 'Tipos de manejo'], ['fornecedor', 'Tipos de fornecedor']]
  return (
    <div><PageHeader titulo="Configurações" sub="Moeda: Real (R$). Unidade de peso: quilograma (kg)." />
      <form onSubmit={salvar} className="space-y-4">
        <div className="card grid gap-3 sm:grid-cols-2"><h3 className="font-semibold text-brand-900 sm:col-span-2">Identidade e dados comerciais</h3>
          {T('nome_granja', 'Nome da granja')}{T('subtitulo', 'Subtítulo')}{T('razao_social', 'Razão social')}{T('cnpj', 'CNPJ / CPF')}{T('endereco', 'Endereço')}{T('telefone', 'Telefone')}{T('email', 'E-mail')}
          <Label label="Logotipo"><div className="flex items-center gap-3">{v.logo_url && <img src={v.logo_url} className="h-12 w-12 rounded bg-slate-100 object-contain" alt="" />}<input type="file" accept="image/*" onChange={(e) => logo(e.target.files?.[0] ?? null)} /></div></Label></div>
        <div className="card grid gap-3 sm:grid-cols-3"><h3 className="font-semibold text-brand-900 sm:col-span-3">Limites de alerta</h3>
          {N('limite_mortalidade_pct', 'Mortalidade máxima (%)')}{N('limite_estoque_racao_kg', 'Estoque mínimo de ração (kg)')}{N('limite_estoque_produto', 'Estoque mínimo de produto (un)')}
          {N('dias_alerta_sanidade', 'Antecedência sanidade (dias)')}{N('dias_alerta_pesagem', 'Intervalo de pesagem (dias)')}{N('dias_alerta_comercializacao', 'Antecedência comercialização (dias)')}
          {N('peso_alvo_kg', 'Peso alvo de abate (kg)')}{N('idade_alvo_dias', 'Idade alvo (dias)')}</div>
        {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}<button className="btn-primary">Salvar configurações</button>
      </form>
      <div className="card mt-4"><h3 className="mb-3 font-semibold text-brand-900">Categorias e tipos</h3>
        <div className="mb-3 flex flex-wrap gap-2"><select className="!w-auto" value={novaCat.tipo} onChange={(e) => setNovaCat({ ...novaCat, tipo: e.target.value })}>{tipos.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select>
          <input className="!w-56" placeholder="Novo item" value={novaCat.nome} onChange={(e) => setNovaCat({ ...novaCat, nome: e.target.value })} /><button type="button" className="btn-gold" onClick={addCat}>Adicionar</button></div>
        {tipos.map(([t, l]) => <div key={t} className="mb-3"><div className="text-sm font-semibold text-slate-600">{l}</div><div className="mt-1 flex flex-wrap gap-2">{(cats.data ?? []).filter((c) => c.tipo === t).map((c) =>
          <button type="button" key={c.id} title={c.ativo ? 'Clique para desativar' : 'Clique para reativar'} onClick={async () => { await supabase.from('categorias').update({ ativo: !c.ativo }).eq('id', c.id); inv() }} className={`rounded-full px-3 py-1 text-xs ${c.ativo ? 'bg-brand-100 text-brand-900' : 'bg-slate-100 text-slate-400 line-through'}`}>{c.nome}</button>)}</div></div>)}</div>
      {ctx.isAdmin ? null : null}
    </div>)
}
