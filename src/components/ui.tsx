import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const Logo = ({ size = 36 }: { size?: number }) => <img src="/logo.svg" width={size} height={size} alt="" className="rounded-lg" />

export function Modal({ titulo, onClose, children, largo }: { titulo: string; onClose: () => void; children: ReactNode; largo?: boolean }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl ${largo ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`} role="dialog" aria-label={titulo}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-brand-900">{titulo}</h2>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-slate-100" aria-label="Fechar"><X size={20} /></button></div>
        {children}
      </div>
    </div>
  )
}

export const PageHeader = ({ titulo, sub, children }: { titulo: string; sub?: string; children?: ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-brand-900">{titulo}</h1>{sub && <p className="text-sm text-slate-500">{sub}</p>}</div>
    <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">{children}</div>
  </div>
)

export const Stat = ({ label, valor, sub, tom = 'neutro', icone, grande }: { label: string; valor: string; sub?: string; tom?: 'neutro' | 'bom' | 'ruim' | 'ouro'; icone?: ReactNode; grande?: boolean }) => (
  <div className={`card border-l-4 ${grande ? '!p-4 shadow-md sm:!p-5' : ''} ${tom === 'bom' ? 'border-l-brand-600' : tom === 'ruim' ? 'border-l-red-500' : tom === 'ouro' ? 'border-l-gold' : 'border-l-slate-300'}`}>
    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500"><span>{label}</span>{icone}</div>
    <div className={`mt-1 font-bold ${grande ? 'text-3xl sm:text-4xl' : 'text-2xl'} ${tom === 'ruim' ? 'text-red-600' : 'text-brand-900'}`}>{valor}</div>
    {sub && <div className="text-xs text-slate-500">{sub}</div>}
  </div>
)

export const Secao = ({ titulo, children, cols = 4 }: { titulo: string; children: ReactNode; cols?: 3 | 4 }) => (
  <section className="mt-6"><h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-brand-800">{titulo}</h2>
    <div className={`grid grid-cols-2 gap-3 ${cols === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>{children}</div></section>
)
export const Vazio = ({ texto }: { texto: string }) => <div className="py-10 text-center text-slate-500">{texto}</div>
export const Carregando = () => <div className="py-10 text-center text-slate-500">Carregando…</div>
export const Aviso = ({ tipo = 'info', children }: { tipo?: 'info' | 'erro' | 'ok'; children: ReactNode }) => (
  <div className={`rounded-lg border px-3 py-2 text-sm ${tipo === 'erro' ? 'border-red-200 bg-red-50 text-red-700' : tipo === 'ok' ? 'border-brand-600/30 bg-brand-50 text-brand-900' : 'border-gold/50 bg-gold-100 text-slate-700'}`}>{children}</div>
)
export const Label = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block text-sm font-medium text-slate-700"><span className="mb-1 block">{label}</span>{children}{hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}</label>
)
