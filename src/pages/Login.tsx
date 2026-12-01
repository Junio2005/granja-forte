import { useState } from 'react'
import { supabase, msgErro, configurado } from '../lib/supabase'
import { Aviso, Label, Logo } from '../components/ui'

export function Login() {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [nome, setNome] = useState('')
  const [msg, setMsg] = useState<{ t: 'erro' | 'ok'; m: string } | null>(null); const [ocupado, setOcupado] = useState(false)
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setMsg(null); setOcupado(true)
    if (modo === 'entrar') {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
      if (error) setMsg({ t: 'erro', m: error.message.includes('Invalid') ? 'E-mail ou senha incorretos.' : msgErro(error) })
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { data: { nome } } })
      if (error) setMsg({ t: 'erro', m: msgErro(error) })
      else setMsg({ t: 'ok', m: data.session ? 'Conta criada.' : 'Conta criada. Confirme o e-mail para entrar. Se já existir um administrador, aguarde a liberação dele.' })
    }
    setOcupado(false)
  }
  return (
    <div className="grid min-h-full place-items-center bg-gradient-to-br from-brand-900 to-brand-600 p-4">
      <form onSubmit={enviar} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center"><Logo size={64} /><h1 className="mt-2 text-2xl font-extrabold text-brand-900">GRANJA FORTE</h1><p className="text-sm font-medium text-gold-700">Gestão Avícola Inteligente</p></div>
        {!configurado && <Aviso tipo="erro">Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja .env.example).</Aviso>}
        {modo === 'criar' && <Label label="Nome"><input required value={nome} onChange={(e) => setNome(e.target.value)} /></Label>}
        <Label label="E-mail"><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Label>
        <Label label="Senha"><input type="password" required minLength={8} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} /></Label>
        {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
        <button className="btn-primary w-full" disabled={ocupado}>{modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
        <button type="button" className="w-full text-sm text-brand-600 underline" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg(null) }}>
          {modo === 'entrar' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}</button>
        <p className="text-center text-xs text-slate-500">O primeiro cadastro vira administrador. Os demais precisam de liberação.</p>
      </form>
    </div>
  )
}
