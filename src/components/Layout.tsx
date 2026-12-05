import { useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { Bell, Bird, Egg, FileBarChart, Syringe, Home, LogOut, Menu, Package, Scale, Settings, ShoppingCart, Skull, Truck, Users, Wallet, Wheat, X, Plus, Calculator, ClipboardList, UserCog, Contact } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'
import { Logo } from './ui'
import { carregarAlertas } from '../lib/alertas'

const NAV = [
  { to: '/', label: 'Painel', icon: Home, mod: '' },
  { to: '/lotes', label: 'Lotes', icon: Bird, mod: 'lotes' },
  { to: '/mortalidade', label: 'Mortalidade', icon: Skull, mod: 'mortalidade' },
  { to: '/racao', label: 'Ração', icon: Wheat, mod: 'racao' },
  { to: '/pesagem', label: 'Pesagem', icon: Scale, mod: 'pesagem' },
  { to: '/sanidade', label: 'Sanidade', icon: Syringe, mod: 'sanidade' },
  { to: '/abate', label: 'Abate', icon: Egg, mod: 'abate' },
  { to: '/estoque', label: 'Estoque', icon: Package, mod: 'estoque' },
  { to: '/clientes', label: 'Clientes', icon: Contact, mod: 'clientes' },
  { to: '/vendas', label: 'Vendas', icon: ShoppingCart, mod: 'vendas' },
  { to: '/financeiro', label: 'Financeiro', icon: Wallet, mod: 'financeiro' },
  { to: '/custos', label: 'Custo de produção', icon: Calculator, mod: 'financeiro' },
  { to: '/fornecedores', label: 'Fornecedores', icon: Truck, mod: 'fornecedores' },
  { to: '/relatorios', label: 'Relatórios', icon: FileBarChart, mod: 'relatorios' },
  { to: '/alertas', label: 'Alertas', icon: Bell, mod: '' },
  { to: '/historico', label: 'Histórico', icon: ClipboardList, mod: '@gerente' },
  { to: '/usuarios', label: 'Usuários', icon: UserCog, mod: '@admin' },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, mod: '@admin' },
]
const RAPIDAS = [
  { to: '/lotes?novo=1', label: 'Registrar compra', mod: 'lotes', icon: Bird },
  { to: '/mortalidade?novo=1', label: 'Registrar mortalidade', mod: 'mortalidade', icon: Skull },
  { to: '/racao?novo=consumo', label: 'Registrar consumo de ração', mod: 'racao', icon: Wheat },
  { to: '/pesagem?novo=1', label: 'Registrar pesagem', mod: 'pesagem', icon: Scale },
  { to: '/abate?novo=1', label: 'Registrar abate', mod: 'abate', icon: Egg },
  { to: '/vendas?novo=1', label: 'Registrar venda', mod: 'vendas', icon: ShoppingCart },
  { to: '/financeiro?novo=1', label: 'Registrar despesa', mod: 'financeiro', icon: Wallet },
]

export function Layout() {
  const { config, profile, can, isAdmin, isManager, sair } = useAuth()
  const [aberto, setAberto] = useState(false)
  const [rapido, setRapido] = useState(false)
  const alertas = useQuery({ queryKey: ['t', 'alertas'], queryFn: () => carregarAlertas(config), refetchInterval: 120000 })
  const visivel = (m: string) => (m === '' ? true : m === '@admin' ? isAdmin : m === '@gerente' ? isManager : can(m))
  const itens = NAV.filter((i) => visivel(i.mod))
  const nAl = alertas.data?.length ?? 0
  const link = ({ isActive }: { isActive: boolean }) => `flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium ${isActive ? 'bg-gold text-brand-900' : 'text-white/85 hover:bg-white/10'}`
  const menu = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
      {itens.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.to === '/'} className={link} onClick={() => setAberto(false)}>
          <i.icon size={19} /><span className="flex-1">{i.label}</span>
          {i.to === '/alertas' && nAl > 0 && <span className="rounded-full bg-red-500 px-2 text-xs font-bold text-white">{nAl}</span>}
        </NavLink>))}
    </nav>)
  const marca = (
    <div className="flex items-center gap-3 p-4">
      {config.logo_url ? <img src={config.logo_url} alt="" className="h-10 w-10 rounded-lg bg-white object-contain" /> : <Logo size={40} />}
      <div className="leading-tight"><div className="font-semibold tracking-tight text-white">{config.nome_granja}</div><div className="text-[11px] text-gold">{config.subtitulo}</div></div>
    </div>)
  const rodape = (
    <div className="border-t border-white/15 p-3 text-xs text-white/80">
      <div className="truncate font-semibold text-white">{profile?.nome}</div><div className="capitalize">{profile?.role}</div>
      <button onClick={sair} className="mt-2 flex items-center gap-2 text-white/80 hover:text-white"><LogOut size={14} /> Sair</button>
    </div>)

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col bg-brand-900 lg:flex">{marca}{menu}{rodape}</aside>
      {aberto && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setAberto(false)} />
        <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-brand-900">{marca}{menu}{rodape}</aside></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 bg-brand-900 px-2 py-0.5 text-white lg:hidden">
          <button onClick={() => setAberto(true)} aria-label="Menu" className="p-2"><Menu /></button>
          <div className="flex-1 font-bold">{config.nome_granja}</div>
          <Link to="/alertas" className="relative p-2" aria-label="Alertas"><Bell />{nAl > 0 && <span className="absolute right-0 top-0 rounded-full bg-red-500 px-1.5 text-[10px] font-bold">{nAl}</span>}</Link>
        </header>
        <main className="flex-1 overflow-y-auto p-2.5 pb-24 sm:p-5 lg:pb-8"><div className="mx-auto max-w-7xl"><Outlet /></div></main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t vidro pb-[env(safe-area-inset-bottom)] lg:hidden">
          <Aba to="/" icon={Home} label="Painel" /><Aba to="/lotes" icon={Bird} label="Lotes" />
          <button onClick={() => setRapido(true)} className="relative -mt-4 flex flex-col items-center" aria-label="Registrar"><span className="grid h-12 w-12 place-items-center rounded-full bg-gold text-brand-900 shadow-lg"><Plus size={26} /></span></button>
          <Aba to="/vendas" icon={ShoppingCart} label="Vendas" /><Aba to="/alertas" icon={Bell} label="Alertas" />
        </nav>
        <button onClick={() => setRapido(true)} className="btn-gold fixed bottom-6 right-6 z-30 hidden !rounded-full !px-5 !py-3 shadow-lg lg:flex"><Plus /> Registrar</button>
      </div>
      {rapido && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && setRapido(false)}>
          <div className="w-full max-w-md rounded-t-[18px] bg-white p-4 sm:rounded-[18px]">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold text-brand-900">O que deseja registrar?</h2><button onClick={() => setRapido(false)} aria-label="Fechar"><X /></button></div>
            <div className="grid gap-1.5">{RAPIDAS.filter((r) => can(r.mod)).map((r) => (
              <Link key={r.to} to={r.to} onClick={() => setRapido(false)} className="flex min-h-12 items-center gap-3 rounded-full bg-brand-600 px-5 text-base font-semibold text-white active:scale-95 hover:bg-brand-800"><r.icon size={24} className="text-gold" />{r.label}</Link>))}</div>
          </div>
        </div>)}
    </div>
  )
}
const Aba = ({ to, icon: I, label }: { to: string; icon: any; label: string }) => (
  <NavLink to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0 py-1.5 text-[10px] font-medium ${isActive ? 'text-brand-600' : 'text-slate-500'}`}><I size={20} />{label}</NavLink>)
