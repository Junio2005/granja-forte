import type { Row } from '../lib/types'
import { brl, dataBR, kg, num, pct } from '../lib/format'
import type { CrudConfig } from './CrudPage'

const nome = (k: string) => (r: Row) => r[k]?.nome ?? '—'
const Badge = ({ ok, sim, nao }: { ok: boolean; sim: string; nao: string }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? 'bg-brand-100 text-brand-900' : 'bg-gold-100 text-gold-700'}`}>{ok ? sim : nao}</span>)
const FORMAS = [{ value: 'dinheiro', label: 'Dinheiro' }, { value: 'pix', label: 'PIX' }, { value: 'cartao', label: 'Cartão' }, { value: 'transferencia', label: 'Transferência' }, { value: 'a_prazo', label: 'A prazo' }]
export const rotuloForma = (v: string) => FORMAS.find((f) => f.value === v)?.label ?? v
const positivo = (v: Row, k: string, rot: string) => (Number(v[k]) > 0 ? null : `${rot} deve ser maior que zero.`)

export const lotesCfg: CrudConfig = {
  tabela: 'lotes', fonte: 'v_lotes_resumo', titulo: 'Lotes', sub: 'Cada ciclo de criação, com histórico e indicadores próprios.', botaoNovo: 'Novo lote', modulo: 'lotes',
  ordem: { col: 'data_entrada' },
  colunas: [
    { key: 'nome', label: 'Lote', render: (r) => <b>{r.nome}</b> }, { key: 'data_entrada', label: 'Entrada', render: (r) => dataBR(r.data_entrada) },
    { key: 'comprados', label: 'Comprados', right: true, render: (r) => num(r.comprados) }, { key: 'vivas', label: 'Vivas', right: true, render: (r) => num(r.vivas) },
    { key: 'mortos', label: 'Mortas', right: true, render: (r) => `${num(r.mortos)} (${pct(r.mortalidade_pct)})` },
    { key: 'peso', label: 'Peso médio', right: true, render: (r) => (r.ultimo_peso_medio ? kg(r.ultimo_peso_medio, 3) : '—') },
    { key: 'galpao', label: 'Galpão' }, { key: 'prev', label: 'Previsão', render: (r) => dataBR(r.previsao_comercializacao) },
    { key: 'status', label: 'Situação', render: (r) => <Badge ok={r.status === 'em_andamento'} sim="Em andamento" nao="Encerrado" /> },
  ],
  campos: [
    { name: 'nome', label: 'Nome ou número do lote', tipo: 'text', required: true },
    { name: 'data_entrada', label: 'Data de entrada', tipo: 'date', required: true },
    { name: 'quantidade', label: 'Quantidade adquirida', tipo: 'number', step: '1', min: 1, required: true },
    { name: 'fornecedor_id', label: 'Fornecedor', tipo: 'select', lookup: 'fornecedores' },
    { name: 'valor_unitario', label: 'Valor unitário (R$)', tipo: 'number', min: 0, required: true, calc: (v) => (v.quantidade && v.valor_unitario ? `Total da compra: ${brl(v.quantidade * v.valor_unitario)}` : null) },
    { name: 'linhagem', label: 'Raça ou linhagem', tipo: 'text' },
    { name: 'idade_inicial_dias', label: 'Idade inicial (dias)', tipo: 'number', step: '1', min: 0, padrao: 1 },
    { name: 'galpao', label: 'Galpão / local', tipo: 'text' },
    { name: 'previsao_comercializacao', label: 'Previsão de comercialização', tipo: 'date' },
    { name: 'status', label: 'Situação', tipo: 'select', opcoes: [{ value: 'em_andamento', label: 'Em andamento' }, { value: 'encerrado', label: 'Encerrado' }], padrao: 'em_andamento', required: true },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => positivo(v, 'quantidade', 'Quantidade'),
}

export const mortalidadeCfg: CrudConfig = {
  tabela: 'mortalidade', titulo: 'Mortalidade', sub: 'Registro diário de aves mortas por lote.', botaoNovo: 'Registrar mortalidade', modulo: 'mortalidade',
  select: '*, lotes(nome)', ordem: { col: 'data' }, filtroLote: true, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'lote', label: 'Lote', render: nome('lotes') },
    { key: 'quantidade', label: 'Mortas', right: true }, { key: 'causa', label: 'Causa provável' }, { key: 'observacoes', label: 'Observações' }],
  campos: [
    { name: 'lote_id', label: 'Lote', tipo: 'select', lookup: 'lotes_ativos', required: true }, { name: 'data', label: 'Data', tipo: 'date', required: true },
    { name: 'quantidade', label: 'Quantidade de aves mortas', tipo: 'number', step: '1', min: 1, required: true },
    { name: 'causa', label: 'Causa provável', tipo: 'select', lookup: { cat: 'causa_morte' } },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  rodape: (rows) => <tr><td className="td" colSpan={2}>Total</td><td className="td text-right">{num(rows.reduce((s, r) => s + r.quantidade, 0))}</td><td colSpan={3} /></tr>,
}

export const racaoComprasCfg: CrudConfig = {
  tabela: 'racao_compras', titulo: 'Compras de ração', botaoNovo: 'Registrar compra de ração', modulo: 'racao',
  select: '*, fornecedores(nome)', ordem: { col: 'data' }, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'tipo', label: 'Tipo' }, { key: 'f', label: 'Fornecedor', render: nome('fornecedores') },
    { key: 'quantidade_kg', label: 'Quantidade', right: true, render: (r) => kg(r.quantidade_kg) }, { key: 'valor_kg', label: 'R$/kg', right: true, render: (r) => brl(r.valor_kg) },
    { key: 'valor_total', label: 'Total', right: true, render: (r) => brl(r.valor_total) }, { key: 'pago', label: 'Pagamento', render: (r) => <Badge ok={r.pago} sim="Pago" nao="A pagar" /> }],
  campos: [
    { name: 'data', label: 'Data da compra', tipo: 'date', required: true }, { name: 'tipo', label: 'Tipo de ração', tipo: 'select', lookup: { cat: 'racao' }, required: true },
    { name: 'fornecedor_id', label: 'Fornecedor', tipo: 'select', lookup: 'fornecedores' },
    { name: 'quantidade_kg', label: 'Quantidade (kg)', tipo: 'number', min: 0, required: true },
    { name: 'valor_kg', label: 'Valor por kg (R$)', tipo: 'number', min: 0, required: true, calc: (v) => (v.quantidade_kg && v.valor_kg ? `Valor total: ${brl(v.quantidade_kg * v.valor_kg)}` : null) },
    { name: 'pago', label: 'Já foi pago', tipo: 'checkbox', padrao: true }, { name: 'vencimento', label: 'Vencimento', tipo: 'date', showIf: (v) => !v.pago },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => positivo(v, 'quantidade_kg', 'Quantidade'),
}

export const racaoConsumoCfg: CrudConfig = {
  tabela: 'racao_consumo', titulo: 'Consumo de ração', botaoNovo: 'Registrar consumo de ração', modulo: 'racao',
  select: '*, lotes(nome)', ordem: { col: 'data' }, filtroLote: true, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'lote', label: 'Lote', render: nome('lotes') }, { key: 'tipo', label: 'Tipo' },
    { key: 'quantidade_kg', label: 'Consumido', right: true, render: (r) => kg(r.quantidade_kg) }, { key: 'observacoes', label: 'Observações' }],
  campos: [
    { name: 'data', label: 'Data', tipo: 'date', required: true }, { name: 'lote_id', label: 'Lote atendido', tipo: 'select', lookup: 'lotes_ativos', required: true },
    { name: 'tipo', label: 'Tipo de ração', tipo: 'select', lookup: { cat: 'racao' }, required: true },
    { name: 'quantidade_kg', label: 'Quantidade consumida (kg)', tipo: 'number', min: 0, required: true },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => positivo(v, 'quantidade_kg', 'Quantidade'),
}

export const pesagensCfg: CrudConfig = {
  tabela: 'pesagens', titulo: 'Pesagens', sub: 'Acompanhe o desenvolvimento das aves.', botaoNovo: 'Registrar pesagem', modulo: 'pesagem',
  select: '*, lotes(nome)', ordem: { col: 'data' }, filtroLote: true, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'lote', label: 'Lote', render: nome('lotes') },
    { key: 'aves_pesadas', label: 'Aves pesadas', right: true }, { key: 'peso_total_kg', label: 'Peso total', right: true, render: (r) => kg(r.peso_total_kg, 3) },
    { key: 'peso_medio_kg', label: 'Peso médio', right: true, render: (r) => <b>{kg(r.peso_medio_kg, 3)}</b> }, { key: 'observacoes', label: 'Observações' }],
  campos: [
    { name: 'lote_id', label: 'Lote', tipo: 'select', lookup: 'lotes_ativos', required: true }, { name: 'data', label: 'Data da pesagem', tipo: 'date', required: true },
    { name: 'aves_pesadas', label: 'Quantidade de aves pesadas', tipo: 'number', step: '1', min: 1, required: true },
    { name: 'peso_total_kg', label: 'Peso total (kg)', tipo: 'number', min: 0, required: true, calc: (v) => (v.aves_pesadas > 0 && v.peso_total_kg > 0 ? `Peso médio: ${kg(v.peso_total_kg / v.aves_pesadas, 3)}` : null) },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => positivo(v, 'aves_pesadas', 'Quantidade de aves') ?? positivo(v, 'peso_total_kg', 'Peso total'),
}

export const sanidadeCfg: CrudConfig = {
  tabela: 'sanidade', titulo: 'Manejo e sanidade', sub: 'Vacinas, medicamentos, vitaminas e tratamentos.', botaoNovo: 'Registrar procedimento', modulo: 'sanidade',
  select: '*, lotes(nome)', ordem: { col: 'data_aplicacao' }, filtroLote: true,
  colunas: [{ key: 'data_aplicacao', label: 'Data', render: (r) => dataBR(r.data_aplicacao) }, { key: 'tipo', label: 'Tipo' }, { key: 'produto', label: 'Produto' },
    { key: 'lote', label: 'Lote', render: nome('lotes') }, { key: 'quantidade', label: 'Quantidade' }, { key: 'responsavel', label: 'Responsável' },
    { key: 'custo', label: 'Custo', right: true, render: (r) => brl(r.custo) }, { key: 'proxima', label: 'Próxima', render: (r) => dataBR(r.proxima_aplicacao) },
    { key: 'concluida', label: 'Situação', render: (r) => <Badge ok={r.concluida} sim="Aplicado" nao="Agendado" /> }],
  campos: [
    { name: 'tipo', label: 'Tipo', tipo: 'select', lookup: { cat: 'sanidade' }, required: true }, { name: 'produto', label: 'Produto / procedimento', tipo: 'text', required: true },
    { name: 'lote_id', label: 'Lote', tipo: 'select', lookup: 'lotes_ativos' },
    { name: 'data_aplicacao', label: 'Data de aplicação (ou prevista)', tipo: 'date', required: true },
    { name: 'concluida', label: 'Já aplicado (desmarque para agendar)', tipo: 'checkbox', padrao: true },
    { name: 'quantidade', label: 'Quantidade utilizada', tipo: 'text' }, { name: 'responsavel', label: 'Responsável', tipo: 'text' },
    { name: 'custo', label: 'Custo (R$)', tipo: 'number', min: 0, padrao: 0, hint: 'Se informado, vira despesa automaticamente.' },
    { name: 'proxima_aplicacao', label: 'Próxima aplicação', tipo: 'date' },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
}

export const abatesCfg: CrudConfig = {
  tabela: 'abates', titulo: 'Abate e processamento', sub: 'Cada abate gera entrada no estoque de produtos.', botaoNovo: 'Registrar abate', modulo: 'abate',
  select: '*, lotes(nome), produtos(nome)', ordem: { col: 'data' }, filtroLote: true, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'lote', label: 'Lote', render: nome('lotes') },
    { key: 'aves_encaminhadas', label: 'Encaminhadas', right: true }, { key: 'aves_abatidas', label: 'Abatidas', right: true }, { key: 'perdas', label: 'Perdas', right: true },
    { key: 'peso_final_total_kg', label: 'Peso final', right: true, render: (r) => kg(r.peso_final_total_kg) }, { key: 'peso_medio_kg', label: 'Médio/un', right: true, render: (r) => kg(r.peso_medio_kg, 3) },
    { key: 'custo_processamento', label: 'Custo', right: true, render: (r) => brl(r.custo_processamento) }, { key: 'local_processamento', label: 'Local' },
    { key: 'inspecao_numero', label: 'Inspeção' }],
  campos: [
    { name: 'data', label: 'Data do abate', tipo: 'date', required: true }, { name: 'lote_id', label: 'Lote de origem', tipo: 'select', lookup: 'lotes_ativos', required: true },
    { name: 'aves_encaminhadas', label: 'Aves encaminhadas', tipo: 'number', step: '1', min: 1, required: true },
    { name: 'aves_abatidas', label: 'Aves efetivamente abatidas', tipo: 'number', step: '1', min: 1, required: true },
    { name: 'peso_vivo_total_kg', label: 'Peso vivo total (kg)', tipo: 'number', min: 0 },
    { name: 'peso_final_total_kg', label: 'Peso final após processamento (kg)', tipo: 'number', min: 0, required: true, calc: (v) => (v.aves_abatidas > 0 && v.peso_final_total_kg > 0 ? `Peso médio por unidade: ${kg(v.peso_final_total_kg / v.aves_abatidas, 3)}` : null) },
    { name: 'perdas', label: 'Perdas e descartes (aves)', tipo: 'number', step: '1', min: 0, padrao: 0, hint: 'Descontadas do estoque disponível.' },
    { name: 'custo_processamento', label: 'Custo de processamento (R$)', tipo: 'number', min: 0, padrao: 0 },
    { name: 'produto_id', label: 'Produto gerado no estoque', tipo: 'select', lookup: 'produtos', hint: 'Em branco = frango inteiro.' },
    { name: 'data_validade', label: 'Validade', tipo: 'date' }, { name: 'armazenamento', label: 'Condições de armazenamento', tipo: 'text' },
    { name: 'local_processamento', label: 'Local de processamento', tipo: 'text' }, { name: 'responsavel', label: 'Responsável', tipo: 'text' },
    { name: 'inspecao_orgao', label: 'Serviço de inspeção (SIM/SIE/SIF)', tipo: 'text' }, { name: 'inspecao_numero', label: 'Nº do registro / inspeção', tipo: 'text' },
    { name: 'documento_sanitario', label: 'Documento sanitário (GTA, laudo…)', tipo: 'text' },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => (Number(v.aves_abatidas) > Number(v.aves_encaminhadas) ? 'Abatidas não pode ser maior que encaminhadas.' : Number(v.perdas || 0) > Number(v.aves_abatidas) ? 'Perdas maiores que as aves abatidas.' : null),
}

export const movimentosCfg: CrudConfig = {
  tabela: 'estoque_movimentos', titulo: 'Movimentações de estoque', botaoNovo: 'Nova movimentação', modulo: 'estoque',
  select: '*, produtos(nome), lotes(nome)', ordem: { col: 'data' }, filtroData: 'data',
  colunas: [{ key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'p', label: 'Produto', render: nome('produtos') },
    { key: 'tipo', label: 'Tipo', render: (r) => <span className="capitalize">{r.tipo}{r.origem ? ' (auto)' : ''}</span> }, { key: 'quantidade', label: 'Qtd (un)', right: true, render: (r) => num(r.quantidade) },
    { key: 'peso_kg', label: 'Peso', right: true, render: (r) => kg(r.peso_kg) }, { key: 'l', label: 'Lote', render: nome('lotes') },
    { key: 'v', label: 'Validade', render: (r) => dataBR(r.data_validade) }, { key: 'armazenamento', label: 'Armazenamento' }],
  campos: [
    { name: 'data', label: 'Data', tipo: 'date', required: true }, { name: 'produto_id', label: 'Produto', tipo: 'select', lookup: 'produtos', required: true },
    { name: 'tipo', label: 'Tipo', tipo: 'select', required: true, opcoes: [{ value: 'entrada', label: 'Entrada' }, { value: 'saida', label: 'Saída' }, { value: 'perda', label: 'Perda' }, { value: 'ajuste', label: 'Ajuste (+/−)' }] },
    { name: 'quantidade', label: 'Quantidade (un)', tipo: 'number', required: true, hint: 'Ajuste aceita valor negativo.' }, { name: 'peso_kg', label: 'Peso (kg)', tipo: 'number', padrao: 0 },
    { name: 'lote_id', label: 'Lote de origem', tipo: 'select', lookup: 'lotes' }, { name: 'data_processamento', label: 'Data de processamento', tipo: 'date' },
    { name: 'data_validade', label: 'Validade', tipo: 'date' }, { name: 'armazenamento', label: 'Condições de armazenamento', tipo: 'text' },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' },
  ],
  validar: (v) => (v.tipo !== 'ajuste' && Number(v.quantidade) <= 0 ? 'Quantidade deve ser maior que zero.' : null),
}

export const clientesCfg: CrudConfig = {
  tabela: 'clientes', fonte: 'v_clientes_resumo', titulo: 'Clientes', botaoNovo: 'Novo cliente', modulo: 'clientes', ordem: { col: 'nome', asc: true },
  colunas: [{ key: 'nome', label: 'Nome', render: (r) => <b>{r.nome}</b> }, { key: 'tipo_pessoa', label: 'Tipo', render: (r) => (r.tipo_pessoa === 'J' ? 'Jurídica' : 'Física') },
    { key: 'documento', label: 'CPF/CNPJ' }, { key: 'telefone', label: 'Telefone' }, { key: 'pedidos', label: 'Pedidos', right: true },
    { key: 'total_comprado', label: 'Total comprado', right: true, render: (r) => brl(r.total_comprado) },
    { key: 'valor_pendente', label: 'Pendente', right: true, render: (r) => <span className={Number(r.valor_pendente) > 0 ? 'font-semibold text-red-600' : ''}>{brl(r.valor_pendente)}</span> }],
  campos: [
    { name: 'nome', label: 'Nome', tipo: 'text', required: true },
    { name: 'tipo_pessoa', label: 'Tipo de pessoa', tipo: 'select', required: true, padrao: 'F', opcoes: [{ value: 'F', label: 'Pessoa física' }, { value: 'J', label: 'Pessoa jurídica' }] },
    { name: 'documento', label: 'CPF ou CNPJ', tipo: 'text' }, { name: 'telefone', label: 'Telefone', tipo: 'tel' }, { name: 'endereco', label: 'Endereço', tipo: 'text' },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' }, { name: 'ativo', label: 'Ativo', tipo: 'checkbox', padrao: true },
  ],
  validar: (v) => {
    const d = String(v.documento ?? '').replace(/\D/g, '')
    return d && d.length !== (v.tipo_pessoa === 'J' ? 14 : 11) ? `Documento deve ter ${v.tipo_pessoa === 'J' ? '14 dígitos (CNPJ)' : '11 dígitos (CPF)'}.` : null
  },
}

export const fornecedoresCfg: CrudConfig = {
  tabela: 'fornecedores', titulo: 'Fornecedores', sub: 'Histórico de compras e pagamentos por fornecedor na aba Financeiro.', botaoNovo: 'Novo fornecedor', modulo: 'fornecedores', ordem: { col: 'nome', asc: true },
  colunas: [{ key: 'nome', label: 'Nome', render: (r) => <b>{r.nome}</b> }, { key: 'categoria', label: 'Categoria' }, { key: 'documento', label: 'CPF/CNPJ' }, { key: 'telefone', label: 'Telefone' }, { key: 'endereco', label: 'Endereço' }],
  campos: [
    { name: 'nome', label: 'Nome', tipo: 'text', required: true }, { name: 'categoria', label: 'Tipo de fornecedor', tipo: 'select', lookup: { cat: 'fornecedor' } },
    { name: 'documento', label: 'CPF ou CNPJ', tipo: 'text' }, { name: 'telefone', label: 'Telefone', tipo: 'tel' }, { name: 'endereco', label: 'Endereço', tipo: 'text' },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea' }, { name: 'ativo', label: 'Ativo', tipo: 'checkbox', padrao: true },
  ],
}

const totalVenda = (v: Row) => Math.max(0, (v.cobranca === 'kg' ? Number(v.peso_total_kg || 0) : Number(v.quantidade || 0)) * Number(v.preco || 0) - Number(v.desconto || 0))
export const vendasCfg: CrudConfig = {
  tabela: 'vendas', titulo: 'Vendas e pedidos', sub: 'Estoque é conferido e baixado automaticamente.', botaoNovo: 'Registrar venda', modulo: 'vendas',
  select: '*, clientes(nome, telefone, documento, endereco), produtos(nome)', ordem: { col: 'data' }, filtroData: 'data',
  colunas: [{ key: 'numero', label: 'Nº', render: (r) => `#${r.numero}` }, { key: 'data', label: 'Data', render: (r) => dataBR(r.data) }, { key: 'c', label: 'Cliente', render: (r) => r.clientes?.nome ?? 'Consumidor' },
    { key: 'p', label: 'Produto', render: nome('produtos') }, { key: 'quantidade', label: 'Aves', right: true }, { key: 'peso_total_kg', label: 'Peso', right: true, render: (r) => kg(r.peso_total_kg) },
    { key: 'valor_total', label: 'Total', right: true, render: (r) => <b>{brl(r.valor_total)}</b> }, { key: 'forma_pagamento', label: 'Pagamento', render: (r) => rotuloForma(r.forma_pagamento) },
    { key: 'pago', label: 'Situação', render: (r) => <Badge ok={r.pago} sim="Pago" nao="Pendente" /> }, { key: 'entrega', label: 'Entrega', render: (r) => (r.entrega === 'entrega' ? 'Entrega' : 'Retirada') }],
  campos: [
    { name: 'cliente_id', label: 'Cliente', tipo: 'select', lookup: 'clientes' }, { name: 'data', label: 'Data da venda', tipo: 'date', required: true },
    { name: 'produto_id', label: 'Produto', tipo: 'select', lookup: 'produtos', required: true }, { name: 'lote_id', label: 'Lote de origem (opcional)', tipo: 'select', lookup: 'lotes', hint: 'Usado no custo/lucro por lote.' },
    { name: 'quantidade', label: 'Quantidade de frangos', tipo: 'number', step: '1', min: 1, required: true }, { name: 'peso_total_kg', label: 'Peso total (kg)', tipo: 'number', min: 0, padrao: 0 },
    { name: 'cobranca', label: 'Cobrar por', tipo: 'select', required: true, padrao: 'kg', opcoes: [{ value: 'kg', label: 'Quilo' }, { value: 'unidade', label: 'Unidade' }] },
    { name: 'preco', label: 'Preço (R$ por kg ou por unidade)', tipo: 'number', min: 0, required: true }, { name: 'desconto', label: 'Desconto (R$)', tipo: 'number', min: 0, padrao: 0 },
    { name: 'forma_pagamento', label: 'Forma de pagamento', tipo: 'select', required: true, padrao: 'dinheiro', opcoes: FORMAS },
    { name: 'pago', label: 'Pagamento recebido', tipo: 'checkbox', padrao: true }, { name: 'vencimento', label: 'Vencimento', tipo: 'date', showIf: (v) => !v.pago },
    { name: 'entrega', label: 'Entrega ou retirada', tipo: 'select', required: true, padrao: 'retirada', opcoes: [{ value: 'retirada', label: 'Retirada' }, { value: 'entrega', label: 'Entrega' }] },
    { name: 'observacoes', label: 'Observações', tipo: 'textarea', calc: (v) => `Valor total: ${brl(totalVenda(v))}` },
  ],
  validar: (v) => (v.cobranca === 'kg' && !(Number(v.peso_total_kg) > 0) ? 'Informe o peso total para cobrar por quilo.' : v.forma_pagamento === 'a_prazo' && v.pago ? 'Venda a prazo deve ficar como pagamento pendente.' : !v.pago && !v.cliente_id ? 'Venda pendente exige um cliente.' : null),
  rodape: (rows) => <tr><td className="td" colSpan={6}>Total</td><td className="td text-right">{brl(rows.reduce((s, r) => s + Number(r.valor_total), 0))}</td><td colSpan={4} /></tr>,
}
