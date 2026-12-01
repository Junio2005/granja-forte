import { buscar } from './data'
import { gerarAlertas, type Alerta } from './calc'
import { hoje } from './format'
import type { Config } from './types'

const seguro = async <T,>(p: Promise<T[]>): Promise<T[]> => { try { return await p } catch { return [] } } // módulo sem permissão => sem alertas dele

export async function carregarAlertas(cfg: Config): Promise<Alerta[]> {
  const [lotes, racaoSaldo, estoque, pesagens, sanidade, lanc, vendas] = await Promise.all([
    seguro(buscar('v_lotes_resumo')), seguro(buscar('v_racao_saldo')), seguro(buscar('v_estoque_produtos')),
    seguro(buscar('pesagens')), seguro(buscar('sanidade', '*, lotes(nome)')), seguro(buscar('lancamentos')), seguro(buscar('vendas')),
  ])
  return gerarAlertas({ cfg, hoje: hoje(), lotes, racaoSaldo, estoque, pesagens, lanc, vendas,
    sanidade: sanidade.map((s) => ({ ...s, lote_nome: s.lotes?.nome })) })
}
