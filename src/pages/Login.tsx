import { useState } from 'react'
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { supabase, msgErro, configurado, lembrarDeMim } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { Aviso, Logo } from '../components/ui'

type Modo = 'entrar' | 'criar' | 'esqueci'

/** Campo com ícone à esquerda e (opcional) botão à direita. */
function Campo({ icone: Icone, direita, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { icone: typeof Mail; direita?: React.ReactNode }) {
  return (
    <div className="relative">
      <Icone size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input {...p} className="!pl-10 !pr-11" />
      {direita && <div className="absolute right-1 top-1/2 -translate-y-1/2">{direita}</div>}
    </div>
  )
}

export function Login() {
  const { recuperando, fimRecuperacao } = useAuth()
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [nome, setNome] = useState('')
  const [ver, setVer] = useState(false); const [lembrar, setLembrar] = useState(lembrarDeMim())
  const [msg, setMsg] = useState<{ t: 'erro' | 'ok'; m: string } | null>(null); const [ocupado, setOcupado] = useState(false)

  const olho = (
    <button type="button" className="btn-icon text-muted hover:text-ink" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}>
      {ver ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  )

  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); setOcupado(true)
    if (recuperando) {
      const { error } = await supabase.auth.updateUser({ password: senha })
      if (error) setMsg({ t: 'erro', m: msgErro(error) }); else fimRecuperacao()
    } else if (modo === 'entrar') {
      lembrarDeMim(lembrar)
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
      if (error) setMsg({ t: 'erro', m: error.message.includes('Invalid') ? 'E-mail ou senha incorretos.' : msgErro(error) })
    } else if (modo === 'esqueci') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      setMsg(error ? { t: 'erro', m: msgErro(error) } : { t: 'ok', m: 'Se esse e-mail estiver cadastrado, enviamos um link para criar uma nova senha.' })
    } else {
      lembrarDeMim(lembrar)
      const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { data: { nome } } })
      if (error) setMsg({ t: 'erro', m: msgErro(error) })
      else setMsg({ t: 'ok', m: data.session ? 'Conta criada.' : 'Conta criada. Confirme o e-mail para entrar. Se já existir um administrador, aguarde a liberação dele.' })
    }
    setOcupado(false)
  }
  // Troca de modo com uma lâmina verde que cruza o cartão; o conteúdo muda no meio da passada.
  const [varrendo, setVarrendo] = useState(false)
  const trocar = (m: Modo) => {
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (parado || varrendo) { setModo(m); setMsg(null); return }
    setVarrendo(true)
    setTimeout(() => { setModo(m); setMsg(null) }, 320)
    setTimeout(() => setVarrendo(false), 700)
  }
  const titulo = recuperando ? 'Criar nova senha' : modo === 'criar' ? 'Criar conta' : modo === 'esqueci' ? 'Recuperar senha' : 'Entrar'
  const botao = recuperando ? 'Salvar nova senha' : modo === 'criar' ? 'Criar conta' : modo === 'esqueci' ? 'Enviar link' : 'Entrar'

  return (
    <div className="grid min-h-full place-items-center bg-fundo p-4">
      <form onSubmit={enviar} className="relative w-full max-w-sm space-y-3 overflow-hidden rounded-[18px] border border-hairline bg-white p-6">
        {varrendo && <div className="lamina" aria-hidden />}
        <div className="flex flex-col items-center text-center"><Logo size={64} /><h1 className="mt-2 text-3xl font-semibold text-ink">GRANJA FORTE</h1><p className="text-sm font-medium text-gold-700">Gestão Avícola Inteligente</p></div>
        <h2 className="pt-1 text-center text-base font-semibold text-ink">{titulo}</h2>
        {!configurado && <Aviso tipo="erro">Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja .env.example).</Aviso>}
        {modo === 'criar' && !recuperando && <Campo icone={User} required placeholder="Seu nome" aria-label="Nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />}
        {!recuperando && <Campo icone={Mail} type="email" required placeholder="voce@exemplo.com" aria-label="E-mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        {modo !== 'esqueci' && <Campo icone={Lock} direita={olho} type={ver ? 'text' : 'password'} required minLength={8} placeholder={recuperando ? 'Nova senha (mín. 8 caracteres)' : 'Senha (mín. 8 caracteres)'} aria-label="Senha" autoComplete={modo === 'entrar' && !recuperando ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} />}
        {modo === 'entrar' && !recuperando && (
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-ink"><input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar de mim</label>
            <button type="button" className="text-brand-600 underline" onClick={() => trocar('esqueci')}>Esqueci a senha</button>
          </div>
        )}
        {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
        <button className="btn-primary w-full" disabled={ocupado}>{ocupado ? 'Aguarde…' : botao}</button>
        {!recuperando && (modo === 'entrar'
          ? <p className="text-center text-sm text-ink">Primeiro acesso? <button type="button" className="text-brand-600 underline" onClick={() => trocar('criar')}>Criar conta</button></p>
          : <p className="text-center text-sm"><button type="button" className="text-brand-600 underline" onClick={() => trocar('entrar')}>Voltar para entrar</button></p>)}
        {modo === 'criar' && !recuperando && <p className="text-center text-xs text-muted">O primeiro cadastro vira administrador. Os demais precisam de liberação.</p>}
      </form>
    </div>
  )
}
