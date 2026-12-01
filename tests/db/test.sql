\set ON_ERROR_STOP on
create function pg_temp.expect_error(q text, like_msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm like '%' || like_msg || '%' then return; end if;
    raise exception 'erro inesperado: % (esperado conter %)', sqlerrm, like_msg;
  end;
  raise exception 'deveria falhar: %', q;
end $$;
grant execute on function pg_temp.expect_error(text,text) to public;

-- usuários: o primeiro vira administrador ativo; o segundo fica pendente
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','admin@x.com'),('00000000-0000-0000-0000-0000000000b2','func@x.com');
do $$ begin
  assert (select role::text||ativo from profiles where email='admin@x.com') = 'administradortrue', 'primeiro usuário deve ser admin ativo';
  assert (select role::text||ativo from profiles where email='func@x.com') = 'funcionariofalse', 'segundo deve ficar pendente';
end $$;

set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-0000000000a1';
update profiles set ativo = true, modulos = '{mortalidade}' where email = 'func@x.com';

insert into fornecedores(id,nome,categoria) values ('10000000-0000-0000-0000-000000000001','Pintos SA','Pintinhos');
insert into lotes(id,nome,data_entrada,quantidade,fornecedor_id,valor_unitario)
  values ('20000000-0000-0000-0000-000000000001','Lote 1','2026-11-01',100,'10000000-0000-0000-0000-000000000001',1.5);
do $$ begin
  assert (select valor_total from lotes where nome='Lote 1') = 150, 'valor_total do lote';
  assert (select valor from lancamentos where origem='lotes') = 150, 'despesa de pintinhos automática';
end $$;

-- mortalidade
insert into mortalidade(lote_id,data,quantidade,causa) values ('20000000-0000-0000-0000-000000000001','2026-11-05',5,'Calor/Frio');
select pg_temp.expect_error($$insert into mortalidade(lote_id,quantidade) values ('20000000-0000-0000-0000-000000000001',200)$$, 'maior que as aves vivas');

-- ração
insert into racao_compras(tipo,quantidade_kg,valor_kg) values ('Inicial',1000,2);
insert into racao_consumo(lote_id,tipo,quantidade_kg) values ('20000000-0000-0000-0000-000000000001','Inicial',300);
select pg_temp.expect_error($$insert into racao_consumo(lote_id,tipo,quantidade_kg) values ('20000000-0000-0000-0000-000000000001','Inicial',800)$$, 'excede o saldo');
do $$ begin assert (select saldo_kg from v_racao_saldo where tipo='Inicial') = 700, 'saldo de ração'; end $$;

-- pesagem
insert into pesagens(lote_id,aves_pesadas,peso_total_kg) values ('20000000-0000-0000-0000-000000000001',10,12.5);
do $$ begin assert (select peso_medio_kg from pesagens) = 1.25, 'peso médio'; end $$;

-- abate -> estoque
insert into abates(id,lote_id,aves_encaminhadas,aves_abatidas,peso_vivo_total_kg,peso_final_total_kg,perdas,custo_processamento)
  values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',50,50,140,100,2,40);
select pg_temp.expect_error($$insert into abates(lote_id,aves_encaminhadas,aves_abatidas,peso_final_total_kg) values ('20000000-0000-0000-0000-000000000001',60,60,10)$$, 'excedem as aves vivas');
do $$ begin
  assert (select quantidade from v_estoque_produtos where nome='Frango caipirão inteiro') = 48, 'estoque após abate';
  assert (select peso_kg from v_estoque_produtos where nome='Frango caipirão inteiro') = 100, 'peso em estoque';
end $$;

-- vendas
insert into clientes(id,nome) values ('40000000-0000-0000-0000-000000000001','Maria');
insert into vendas(id,cliente_id,produto_id,lote_id,quantidade,peso_total_kg,preco,desconto,forma_pagamento,pago)
  select '50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',id,'20000000-0000-0000-0000-000000000001',10,25,20,0,'pix',true
  from produtos where nome='Frango caipirão inteiro';
do $$ begin
  assert (select valor_total from vendas) = 500, 'valor da venda';
  assert (select quantidade from v_estoque_produtos where nome='Frango caipirão inteiro') = 38, 'estoque após venda';
end $$;
select pg_temp.expect_error($$insert into vendas(produto_id,quantidade,peso_total_kg,preco) select id,100,10,20 from produtos where nome='Frango caipirão inteiro'$$, 'Venda bloqueada');
-- venda a prazo e baixa pelo financeiro
insert into vendas(id,cliente_id,produto_id,quantidade,peso_total_kg,preco,forma_pagamento,pago,vencimento)
  select '50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001',id,4,10,20,'a_prazo',false,'2026-12-20'
  from produtos where nome='Frango caipirão inteiro';
do $$ begin
  assert (select valor_pendente from v_clientes_resumo) = 200, 'valor pendente do cliente';
  assert (select data_pagamento is null from lancamentos where origem_id='50000000-0000-0000-0000-000000000002'), 'a prazo sem pagamento';
end $$;
update lancamentos set pago = true, valor = 9999 where origem_id='50000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select pago from vendas where id='50000000-0000-0000-0000-000000000002'), 'baixa propaga para a venda';
  assert (select valor from lancamentos where origem_id='50000000-0000-0000-0000-000000000002') = 200, 'valor do lançamento automático é protegido';
  assert (select valor_pendente from v_clientes_resumo) = 0, 'pendente zerado';
end $$;
select pg_temp.expect_error($$delete from lancamentos where origem='vendas'$$, 'gerado automaticamente');
-- cancelar venda devolve estoque e remove receita
delete from vendas where id='50000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select quantidade from v_estoque_produtos where nome='Frango caipirão inteiro') = 38, 'estoque devolvido';
  assert not exists(select 1 from lancamentos where origem_id='50000000-0000-0000-0000-000000000002'), 'receita removida';
end $$;

-- resumo do lote: vivas 100-5-50=45; custo = 150 pintos + 40 abate + 600 ração
do $$ declare r record; begin
  select * into r from v_lotes_resumo;
  assert r.vivas = 45 and r.mortos = 5 and r.mortalidade_pct = 5.00, 'vivas/mortalidade: ' || r::text;
  assert r.custo_total = 790, 'custo total: ' || r.custo_total;
  assert r.receita = 500 and r.resultado = -290, 'resultado: ' || r.resultado;
  assert r.custo_por_kg = 7.9, 'custo por kg: ' || r.custo_por_kg;
  assert r.custo_racao = 600, 'custo ração';
end $$;

-- auditoria
do $$ begin assert exists(select 1 from audit_log where tabela='lotes' and acao='INSERT' and user_nome='admin'), 'auditoria registra quem fez'; end $$;

-- ===== permissões: funcionário só com módulo mortalidade =====
set request.jwt.sub = '00000000-0000-0000-0000-0000000000b2';
insert into mortalidade(lote_id,quantidade) values ('20000000-0000-0000-0000-000000000001',1);
select pg_temp.expect_error($$insert into lotes(nome,data_entrada,quantidade) values ('X','2026-11-01',10)$$, 'row-level security');
select pg_temp.expect_error($$insert into vendas(produto_id,quantidade,peso_total_kg,preco) select id,1,1,1 from produtos limit 1$$, 'row-level security');
do $$ begin
  assert (select count(*) from lancamentos) = 0, 'funcionário não vê financeiro';
  assert (select count(*) from vendas) = 0, 'funcionário não vê vendas';
  assert (select count(*) from audit_log) = 0, 'funcionário não vê auditoria';
  assert (select count(*) from lotes) = 1, 'funcionário vê lotes';
end $$;
update profiles set role = 'administrador', modulos = '{vendas}' where email = 'func@x.com';
do $$ begin assert (select role::text from profiles where email='func@x.com') = 'funcionario', 'não pode se promover'; end $$;
delete from mortalidade; -- RLS: sem permissão de exclusão => 0 linhas
do $$ begin assert (select count(*) from mortalidade) = 2, 'funcionário não exclui'; end $$;
-- registro por funcionário ainda não gera lançamento financeiro indevido
-- usuário inativo / desconhecido não enxerga nada
set request.jwt.sub = '00000000-0000-0000-0000-0000000000c3';
do $$ begin assert (select count(*) from lotes) = 0, 'sem perfil ativo não lê'; end $$;
reset role;
select 'testes ok' as resultado;
-- funções internas não podem ser chamadas pela API por usuário logado
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.expect_error($$select public.sync_lancamento('x', gen_random_uuid(), 'receita', 'Venda de frangos', 'fraude', 999, current_date, null, true, null, null, null)$$, 'permission denied');
select pg_temp.expect_error($$select public.drop_lancamento('vendas', gen_random_uuid())$$, 'permission denied');
reset role;
select 'rpc bloqueado' as resultado;
