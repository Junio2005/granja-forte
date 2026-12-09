import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import { Layout } from './components/Layout'
import { Aviso, Carregando } from './components/ui'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { AbatePage, ClientesPage, CustosPage, EstoquePage, FinanceiroPage, FornecedoresPage, LotesPage, MortalidadePage, PesagemPage, RacaoPage, SanidadePage, VendasPage } from './pages/Modulos'
import { AlertasPage, ConfiguracoesPage, HistoricoPage, UsuariosPage } from './pages/Outras'
const RelatoriosPage = lazy(() => import('./pages/Relatorios').then((m) => ({ default: m.RelatoriosPage })))

function Guarda({ mod, children }: { mod: string; children: JSX.Element }) {
  const { can, isAdmin, isManager } = useAuth()
  const ok = mod === '@admin' ? isAdmin : mod === '@gerente' ? isManager : can(mod)
  return ok ? children : <Aviso tipo="erro">Você não tem acesso a este módulo.</Aviso>
}
export function App() {
  const { session, profile, carregando, sair, recuperando } = useAuth()
  if (carregando) return <Carregando />
  if (!session || recuperando) return <Login />
  if (!profile?.ativo) return (
    <div className="grid min-h-full place-items-center p-4"><div className="card max-w-sm space-y-3 text-center"><h1 className="text-xl font-bold text-brand-900">Acesso pendente</h1>
      <p className="text-slate-600">Seu cadastro foi criado, mas ainda precisa ser liberado por um administrador.</p><button className="btn-ghost" onClick={sair}>Sair</button></div></div>)
  const R = (path: string, mod: string, el: JSX.Element) => <Route path={path} element={<Guarda mod={mod}>{el}</Guarda>} />
  return (
    <Routes><Route element={<Layout />}>
      <Route index element={<Dashboard />} />
      {R('lotes', 'lotes', <LotesPage />)}{R('mortalidade', 'mortalidade', <MortalidadePage />)}{R('racao', 'racao', <RacaoPage />)}{R('pesagem', 'pesagem', <PesagemPage />)}
      {R('sanidade', 'sanidade', <SanidadePage />)}{R('abate', 'abate', <AbatePage />)}{R('estoque', 'estoque', <EstoquePage />)}{R('clientes', 'clientes', <ClientesPage />)}
      {R('vendas', 'vendas', <VendasPage />)}{R('financeiro', 'financeiro', <FinanceiroPage />)}{R('custos', 'financeiro', <CustosPage />)}{R('fornecedores', 'fornecedores', <FornecedoresPage />)}
      {R('relatorios', 'relatorios', <Suspense fallback={<Carregando />}><RelatoriosPage /></Suspense>)}<Route path="alertas" element={<AlertasPage />} />
      {R('historico', '@gerente', <HistoricoPage />)}{R('usuarios', '@admin', <UsuariosPage />)}{R('configuracoes', '@admin', <ConfiguracoesPage />)}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route></Routes>)
}
