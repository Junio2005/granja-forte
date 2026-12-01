export type Role = 'administrador' | 'gerente' | 'funcionario'
export type Row = Record<string, any>
export interface Config {
  nome_granja: string; subtitulo: string; logo_url: string | null
  razao_social: string | null; cnpj: string | null; endereco: string | null; telefone: string | null; email: string | null
  limite_mortalidade_pct: number; limite_estoque_racao_kg: number; limite_estoque_produto: number
  dias_alerta_sanidade: number; dias_alerta_pesagem: number; dias_alerta_comercializacao: number
  peso_alvo_kg: number; idade_alvo_dias: number
}
export const DEFAULT_CONFIG: Config = {
  nome_granja: 'GRANJA FORTE', subtitulo: 'Gestão Avícola Inteligente', logo_url: null,
  razao_social: null, cnpj: null, endereco: null, telefone: null, email: null,
  limite_mortalidade_pct: 5, limite_estoque_racao_kg: 200, limite_estoque_produto: 10,
  dias_alerta_sanidade: 7, dias_alerta_pesagem: 7, dias_alerta_comercializacao: 10, peso_alvo_kg: 2.8, idade_alvo_dias: 90,
}
