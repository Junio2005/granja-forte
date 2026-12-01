export const brl = (v: number | null | undefined) =>
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const num = (v: number | null | undefined, d = 0) =>
  (v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const kg = (v: number | null | undefined, d = 2) => `${num(v, d)} kg`
export const pct = (v: number | null | undefined) => `${num(v, 1)}%`
export const dataBR = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}
export const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const primeiroDiaMes = () => hoje().slice(0, 8) + '01'
