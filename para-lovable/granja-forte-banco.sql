-- GRANJA FORTE — schema base: perfis, permissões, cadastros, módulos operacionais e financeiro.
create extension if not exists pgcrypto;

-- ============ TIPOS ============
create type public.app_role as enum ('administrador','gerente','funcionario');

-- ============ PERFIS ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  role public.app_role not null default 'funcionario',
  ativo boolean not null default false,
  modulos text[] not null default '{}',   -- módulos liberados para funcionário
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare primeiro boolean;
begin
  select not exists(select 1 from public.profiles) into primeiro;
  insert into public.profiles(id, nome, email, role, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), new.email,
          case when primeiro then 'administrador'::public.app_role else 'funcionario'::public.app_role end,
          primeiro);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ FUNÇÕES DE PERMISSÃO ============
create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() and ativo $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = 'administrador', false) $$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() in ('administrador','gerente'), false) $$;

-- leitura/escrita por módulo: admin/gerente tudo; funcionário só módulos liberados
create or replace function public.can_module(modulo text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles p
    where p.id = auth.uid() and p.ativo
      and (p.role in ('administrador','gerente') or modulo = any(p.modulos)))
$$;

-- proteção: usuário comum não altera o próprio papel/ativo/módulos
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.role := old.role; new.ativo := old.ativo; new.modulos := old.modulos; new.email := old.email;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ============ CONFIGURAÇÕES (linha única) ============
create table public.configuracoes (
  id int primary key default 1 check (id = 1),
  nome_granja text not null default 'GRANJA FORTE',
  subtitulo text not null default 'Gestão Avícola Inteligente',
  logo_url text,
  razao_social text, cnpj text, endereco text, telefone text, email text,
  moeda text not null default 'BRL',
  unidade_peso text not null default 'kg',
  limite_mortalidade_pct numeric not null default 5,
  limite_estoque_racao_kg numeric not null default 200,
  limite_estoque_produto numeric not null default 10,
  dias_alerta_sanidade int not null default 7,
  dias_alerta_pesagem int not null default 7,
  dias_alerta_comercializacao int not null default 10,
  peso_alvo_kg numeric not null default 2.8,
  idade_alvo_dias int not null default 90,
  updated_at timestamptz not null default now()
);
insert into public.configuracoes(id) values (1);

-- categorias editáveis (despesas, receitas, tipos de produto, ração, causas de morte, sanidade, fornecedores)
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('despesa','receita','produto','racao','causa_morte','sanidade','fornecedor')),
  nome text not null,
  ativo boolean not null default true,
  unique (tipo, nome)
);
insert into public.categorias(tipo, nome) values
 ('despesa','Compra de pintinhos'),('despesa','Ração'),('despesa','Vacinas e medicamentos'),('despesa','Energia'),
 ('despesa','Água'),('despesa','Mão de obra'),('despesa','Transporte'),('despesa','Abate e processamento'),
 ('despesa','Embalagens'),('despesa','Manutenção'),('despesa','Outras despesas'),
 ('receita','Venda de frangos'),('receita','Venda de outros produtos'),('receita','Outras receitas'),
 ('produto','Frango inteiro'),('produto','Frango resfriado'),('produto','Frango congelado'),('produto','Outro'),
 ('racao','Inicial'),('racao','Crescimento'),('racao','Engorda'),('racao','Outra'),
 ('causa_morte','Doença respiratória'),('causa_morte','Diarreia'),('causa_morte','Calor/Frio'),('causa_morte','Esmagamento'),('causa_morte','Predador'),('causa_morte','Não identificada'),
 ('sanidade','Vacina'),('sanidade','Medicamento'),('sanidade','Vitamina'),('sanidade','Tratamento'),
 ('fornecedor','Pintinhos'),('fornecedor','Rações'),('fornecedor','Medicamentos'),('fornecedor','Vacinas'),
 ('fornecedor','Embalagens'),('fornecedor','Transporte'),('fornecedor','Processamento');

-- ============ CADASTROS ============
create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  nome text not null, categoria text, documento text, telefone text, endereco text, observacoes text,
  ativo boolean not null default true,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo_pessoa text not null default 'F' check (tipo_pessoa in ('F','J')),
  documento text, telefone text, endereco text, observacoes text,
  ativo boolean not null default true,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  categoria text not null default 'Frango inteiro',
  unidade text not null default 'un',
  ativo boolean not null default true
);
insert into public.produtos(nome, categoria) values
 ('Frango caipirão inteiro','Frango inteiro'),('Frango caipirão resfriado','Frango resfriado'),('Frango caipirão congelado','Frango congelado');

-- ============ LOTES ============
create table public.lotes (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  data_entrada date not null,
  quantidade integer not null check (quantidade > 0),
  fornecedor_id uuid references public.fornecedores(id),
  valor_unitario numeric(12,4) not null default 0 check (valor_unitario >= 0),
  valor_total numeric(14,2) generated always as (round(quantidade * valor_unitario, 2)) stored,
  linhagem text, idade_inicial_dias integer not null default 1 check (idade_inicial_dias >= 0),
  galpao text, previsao_comercializacao date,
  status text not null default 'em_andamento' check (status in ('em_andamento','encerrado')),
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.mortalidade (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes(id) on delete cascade,
  data date not null default current_date,
  quantidade integer not null check (quantidade > 0),
  causa text, observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.racao_compras (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  tipo text not null,
  fornecedor_id uuid references public.fornecedores(id),
  quantidade_kg numeric(12,2) not null check (quantidade_kg > 0),
  valor_kg numeric(12,4) not null check (valor_kg >= 0),
  valor_total numeric(14,2) generated always as (round(quantidade_kg * valor_kg, 2)) stored,
  pago boolean not null default true, vencimento date,
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.racao_consumo (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  lote_id uuid not null references public.lotes(id) on delete cascade,
  tipo text not null,
  quantidade_kg numeric(12,2) not null check (quantidade_kg > 0),
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.pesagens (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes(id) on delete cascade,
  data date not null default current_date,
  aves_pesadas integer not null check (aves_pesadas > 0),
  peso_total_kg numeric(12,3) not null check (peso_total_kg > 0),
  peso_medio_kg numeric(10,4) generated always as (round(peso_total_kg / aves_pesadas, 4)) stored,
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

create table public.sanidade (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid references public.lotes(id) on delete cascade,
  tipo text not null default 'Vacina',
  produto text not null,
  data_aplicacao date not null default current_date,
  quantidade text,
  custo numeric(14,2) not null default 0 check (custo >= 0),
  responsavel text,
  proxima_aplicacao date,
  concluida boolean not null default true,
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);

-- ============ ABATE ============
create table public.abates (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  lote_id uuid not null references public.lotes(id),
  aves_encaminhadas integer not null check (aves_encaminhadas > 0),
  aves_abatidas integer not null check (aves_abatidas > 0),
  peso_vivo_total_kg numeric(12,3) not null default 0 check (peso_vivo_total_kg >= 0),
  peso_final_total_kg numeric(12,3) not null check (peso_final_total_kg > 0),
  peso_medio_kg numeric(10,4) generated always as (round(peso_final_total_kg / aves_abatidas, 4)) stored,
  perdas integer not null default 0 check (perdas >= 0),
  custo_processamento numeric(14,2) not null default 0 check (custo_processamento >= 0),
  local_processamento text, responsavel text,
  inspecao_numero text, inspecao_orgao text, documento_sanitario text,
  produto_id uuid references public.produtos(id),
  data_validade date, armazenamento text,
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  check (aves_abatidas <= aves_encaminhadas)
);

-- ============ ESTOQUE ============
create table public.estoque_movimentos (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  produto_id uuid not null references public.produtos(id),
  tipo text not null check (tipo in ('entrada','saida','perda','ajuste')),
  quantidade numeric(12,3) not null,         -- unidades; ajuste pode ser negativo
  peso_kg numeric(12,3) not null default 0,  -- idem
  lote_id uuid references public.lotes(id),
  data_processamento date, data_validade date, armazenamento text,
  origem text, origem_id uuid, observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  check ((tipo = 'ajuste') or (quantidade > 0 and peso_kg >= 0))
);

-- ============ VENDAS ============
create table public.vendas (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid references public.clientes(id),
  data date not null default current_date,
  produto_id uuid not null references public.produtos(id),
  lote_id uuid references public.lotes(id),
  quantidade integer not null check (quantidade > 0),
  peso_total_kg numeric(12,3) not null default 0 check (peso_total_kg >= 0),
  cobranca text not null default 'kg' check (cobranca in ('kg','unidade')),
  preco numeric(12,4) not null check (preco >= 0),
  desconto numeric(14,2) not null default 0 check (desconto >= 0),
  valor_total numeric(14,2) generated always as (
    greatest(0, round((case when cobranca = 'kg' then peso_total_kg else quantidade end) * preco - desconto, 2))) stored,
  forma_pagamento text not null default 'dinheiro' check (forma_pagamento in ('dinheiro','pix','cartao','transferencia','a_prazo')),
  pago boolean not null default true,
  vencimento date,
  entrega text not null default 'retirada' check (entrega in ('entrega','retirada')),
  observacoes text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(),
  check (cobranca <> 'kg' or peso_total_kg > 0)
);

-- ============ FINANCEIRO ============
create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('receita','despesa')),
  categoria text not null,
  descricao text,
  valor numeric(14,2) not null check (valor > 0),
  data date not null default current_date,       -- competência
  vencimento date,
  pago boolean not null default true,
  data_pagamento date,
  lote_id uuid references public.lotes(id),
  fornecedor_id uuid references public.fornecedores(id),
  cliente_id uuid references public.clientes(id),
  origem text, origem_id uuid,                    -- vínculo com registro gerador (automático)
  anexo_path text,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index on public.lancamentos(data);
create index on public.lancamentos(lote_id);
create unique index lancamentos_origem_uk on public.lancamentos(origem, origem_id) where origem is not null;
create index on public.mortalidade(lote_id);
create index on public.racao_consumo(lote_id);
create index on public.pesagens(lote_id, data);
create index on public.estoque_movimentos(produto_id);
create index on public.vendas(cliente_id);

-- ============ HISTÓRICO DE ALTERAÇÕES ============
create table public.audit_log (
  id bigint generated always as identity primary key,
  tabela text not null, registro_id text, acao text not null,
  antes jsonb, depois jsonb,
  user_id uuid default auth.uid(), user_nome text,
  created_at timestamptz not null default now()
);
create index on public.audit_log(created_at desc);

create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid text; nome text;
begin
  select p.nome into nome from public.profiles p where p.id = auth.uid();
  if tg_op = 'DELETE' then rid := to_jsonb(old)->>'id';
    insert into public.audit_log(tabela, registro_id, acao, antes, user_nome) values (tg_table_name, rid, tg_op, to_jsonb(old), nome);
    return old;
  elsif tg_op = 'UPDATE' then rid := to_jsonb(new)->>'id';
    insert into public.audit_log(tabela, registro_id, acao, antes, depois, user_nome) values (tg_table_name, rid, tg_op, to_jsonb(old), to_jsonb(new), nome);
    return new;
  else rid := to_jsonb(new)->>'id';
    insert into public.audit_log(tabela, registro_id, acao, depois, user_nome) values (tg_table_name, rid, tg_op, to_jsonb(new), nome);
    return new;
  end if;
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','configuracoes','categorias','fornecedores','clientes','produtos','lotes','mortalidade',
    'racao_compras','racao_consumo','pesagens','sanidade','abates','estoque_movimentos','vendas','lancamentos'] loop
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t, t);
  end loop;
end $$;
-- GRANJA FORTE — cálculos e integridade no banco: aves vivas, estoque, saldo de ração, lançamentos automáticos.

-- ============ FUNÇÕES DE SALDO ============
create or replace function public.aves_vivas(p_lote uuid, p_ignorar_abate uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select l.quantidade
    - coalesce((select sum(quantidade) from public.mortalidade where lote_id = l.id), 0)::int
    - coalesce((select sum(aves_encaminhadas) from public.abates where lote_id = l.id and id is distinct from p_ignorar_abate), 0)::int
  from public.lotes l where l.id = p_lote
$$;

create or replace function public.saldo_racao(p_tipo text, p_ignorar_consumo uuid default null)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select sum(quantidade_kg) from public.racao_compras where tipo = p_tipo), 0)
       - coalesce((select sum(quantidade_kg) from public.racao_consumo where tipo = p_tipo and id is distinct from p_ignorar_consumo), 0)
$$;

create or replace function public.saldo_produto(p_produto uuid, p_ignorar_mov uuid default null)
returns table(quantidade numeric, peso_kg numeric) language sql stable security definer set search_path = public as $$
  select coalesce(sum(case when tipo in ('entrada','ajuste') then m.quantidade else -m.quantidade end), 0),
         coalesce(sum(case when tipo in ('entrada','ajuste') then m.peso_kg else -m.peso_kg end), 0)
  from public.estoque_movimentos m where m.produto_id = p_produto and m.id is distinct from p_ignorar_mov
$$;

-- ============ VALIDAÇÕES (impedem saldos negativos) ============
create or replace function public.chk_mortalidade() returns trigger
language plpgsql security definer set search_path = public as $$
declare vivas int; mortos_antes int := 0;
begin
  perform pg_advisory_xact_lock(hashtext(new.lote_id::text));
  select public.aves_vivas(new.lote_id) into vivas;
  if tg_op = 'UPDATE' and old.lote_id = new.lote_id then mortos_antes := old.quantidade; end if;
  if new.quantidade > vivas + mortos_antes then
    raise exception 'Mortalidade (%) maior que as aves vivas do lote (%).', new.quantidade, vivas + mortos_antes using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger chk_mortalidade before insert or update on public.mortalidade for each row execute function public.chk_mortalidade();

create or replace function public.chk_racao_consumo() returns trigger
language plpgsql security definer set search_path = public as $$
declare saldo numeric;
begin
  perform pg_advisory_xact_lock(hashtext('racao:' || new.tipo));
  saldo := public.saldo_racao(new.tipo, case when tg_op = 'UPDATE' then new.id end);
  if new.quantidade_kg > saldo then
    raise exception 'Consumo de % kg excede o saldo de ração "%" (% kg).', new.quantidade_kg, new.tipo, saldo using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger chk_racao_consumo before insert or update on public.racao_consumo for each row execute function public.chk_racao_consumo();

create or replace function public.chk_abate() returns trigger
language plpgsql security definer set search_path = public as $$
declare vivas int;
begin
  perform pg_advisory_xact_lock(hashtext(new.lote_id::text));
  if new.perdas > new.aves_abatidas then raise exception 'Perdas maiores que as aves abatidas.' using errcode = 'P0001'; end if;
  vivas := public.aves_vivas(new.lote_id, case when tg_op = 'UPDATE' then new.id end);
  if new.aves_encaminhadas > vivas then
    raise exception 'Aves encaminhadas (%) excedem as aves vivas do lote (%).', new.aves_encaminhadas, vivas using errcode = 'P0001';
  end if;
  if new.produto_id is null then
    select id into new.produto_id from public.produtos where categoria = 'Frango inteiro' and ativo order by nome limit 1;
  end if;
  return new;
end $$;
create trigger chk_abate before insert or update on public.abates for each row execute function public.chk_abate();

create or replace function public.chk_estoque() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if new.tipo in ('saida','perda') then
    perform pg_advisory_xact_lock(hashtext('prod:' || new.produto_id::text));
    select * into s from public.saldo_produto(new.produto_id, case when tg_op = 'UPDATE' then new.id end);
    if new.quantidade > s.quantidade then
      raise exception 'Estoque insuficiente: disponível % un, solicitado % un.', s.quantidade, new.quantidade using errcode = 'P0001';
    end if;
  elsif new.tipo = 'ajuste' then
    perform pg_advisory_xact_lock(hashtext('prod:' || new.produto_id::text));
    select * into s from public.saldo_produto(new.produto_id, case when tg_op = 'UPDATE' then new.id end);
    if s.quantidade + new.quantidade < 0 then
      raise exception 'Ajuste deixaria o estoque negativo.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger chk_estoque before insert or update on public.estoque_movimentos for each row execute function public.chk_estoque();

create or replace function public.chk_venda() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  perform pg_advisory_xact_lock(hashtext('prod:' || new.produto_id::text));
  select q.* into s from public.saldo_produto(new.produto_id,
    (select m.id from public.estoque_movimentos m where m.origem = 'vendas' and m.origem_id = new.id)) q;
  if new.quantidade > s.quantidade then
    raise exception 'Venda bloqueada: estoque disponível % un, venda de % un.', s.quantidade, new.quantidade using errcode = 'P0001';
  end if;
  if new.peso_total_kg > s.peso_kg + 0.0005 then
    raise exception 'Venda bloqueada: estoque disponível % kg, venda de % kg.', s.peso_kg, new.peso_total_kg using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger chk_venda before insert or update on public.vendas for each row execute function public.chk_venda();

-- ============ LANÇAMENTOS AUTOMÁTICOS ============
create or replace function public.sync_lancamento(
  p_origem text, p_origem_id uuid, p_tipo text, p_categoria text, p_descricao text, p_valor numeric,
  p_data date, p_venc date, p_pago boolean, p_lote uuid, p_forn uuid, p_cli uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('granja.sync', '1', true);
  if coalesce(p_valor, 0) <= 0 then
    delete from public.lancamentos where origem = p_origem and origem_id = p_origem_id;
  else
    insert into public.lancamentos(tipo, categoria, descricao, valor, data, vencimento, pago, data_pagamento,
                                   lote_id, fornecedor_id, cliente_id, origem, origem_id)
    values (p_tipo, p_categoria, p_descricao, p_valor, p_data, p_venc, p_pago, case when p_pago then p_data end,
            p_lote, p_forn, p_cli, p_origem, p_origem_id)
    on conflict (origem, origem_id) where origem is not null do update set
      tipo = excluded.tipo, categoria = excluded.categoria, descricao = excluded.descricao, valor = excluded.valor,
      data = excluded.data, vencimento = excluded.vencimento, lote_id = excluded.lote_id,
      fornecedor_id = excluded.fornecedor_id, cliente_id = excluded.cliente_id,
      pago = excluded.pago,
      data_pagamento = case when excluded.pago then coalesce(public.lancamentos.data_pagamento, excluded.data_pagamento) end;
  end if;
  perform set_config('granja.sync', '0', true);
end $$;

create or replace function public.drop_lancamento(p_origem text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('granja.sync', '1', true);
  delete from public.lancamentos where origem = p_origem and origem_id = p_id;
  perform set_config('granja.sync', '0', true);
end $$;

-- lotes -> despesa "Compra de pintinhos"
create or replace function public.trg_lote_fin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.drop_lancamento('lotes', old.id); return old; end if;
  perform public.sync_lancamento('lotes', new.id, 'despesa', 'Compra de pintinhos', 'Pintinhos - ' || new.nome,
    new.valor_total, new.data_entrada, null, true, new.id, new.fornecedor_id, null);
  return new;
end $$;
create trigger lote_fin after insert or update on public.lotes for each row execute function public.trg_lote_fin();
create trigger lote_fin_del before delete on public.lotes for each row execute function public.trg_lote_fin();

-- compra de ração -> despesa "Ração"
create or replace function public.trg_racao_fin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.drop_lancamento('racao_compras', old.id); return old; end if;
  perform public.sync_lancamento('racao_compras', new.id, 'despesa', 'Ração', 'Ração ' || new.tipo || ' - ' || new.quantidade_kg || ' kg',
    new.valor_total, new.data, new.vencimento, new.pago, null, new.fornecedor_id, null);
  return new;
end $$;
create trigger racao_fin after insert or update on public.racao_compras for each row execute function public.trg_racao_fin();
create trigger racao_fin_del before delete on public.racao_compras for each row execute function public.trg_racao_fin();

-- sanidade com custo -> despesa "Vacinas e medicamentos"
create or replace function public.trg_sanidade_fin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.drop_lancamento('sanidade', old.id); return old; end if;
  perform public.sync_lancamento('sanidade', new.id, 'despesa', 'Vacinas e medicamentos', new.tipo || ' - ' || new.produto,
    new.custo, new.data_aplicacao, null, true, new.lote_id, null, null);
  return new;
end $$;
create trigger sanidade_fin after insert or update on public.sanidade for each row execute function public.trg_sanidade_fin();
create trigger sanidade_fin_del before delete on public.sanidade for each row execute function public.trg_sanidade_fin();

-- abate -> despesa de processamento + entrada no estoque
create or replace function public.sync_estoque_origem(p_origem text, p_id uuid, p_data date, p_produto uuid, p_tipo text,
  p_qtd numeric, p_peso numeric, p_lote uuid, p_proc date, p_val date, p_arm text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists(select 1 from public.estoque_movimentos where origem = p_origem and origem_id = p_id) then
    update public.estoque_movimentos set data = p_data, produto_id = p_produto, tipo = p_tipo, quantidade = p_qtd,
      peso_kg = p_peso, lote_id = p_lote, data_processamento = p_proc, data_validade = p_val, armazenamento = p_arm
    where origem = p_origem and origem_id = p_id;
  else
    insert into public.estoque_movimentos(data, produto_id, tipo, quantidade, peso_kg, lote_id, data_processamento,
      data_validade, armazenamento, origem, origem_id)
    values (p_data, p_produto, p_tipo, p_qtd, p_peso, p_lote, p_proc, p_val, p_arm, p_origem, p_id);
  end if;
end $$;
create unique index estoque_origem_uk on public.estoque_movimentos(origem, origem_id) where origem is not null;

create or replace function public.trg_abate_auto() returns trigger
language plpgsql security definer set search_path = public as $$
declare liquidas int;
begin
  if tg_op = 'DELETE' then
    perform public.drop_lancamento('abates', old.id);
    delete from public.estoque_movimentos where origem = 'abates' and origem_id = old.id;
    return old;
  end if;
  perform public.sync_lancamento('abates', new.id, 'despesa', 'Abate e processamento', 'Processamento - abate ' || new.data,
    new.custo_processamento, new.data, null, true, new.lote_id, null, null);
  liquidas := new.aves_abatidas - new.perdas;
  if liquidas > 0 then
    perform public.sync_estoque_origem('abates', new.id, new.data, new.produto_id, 'entrada', liquidas,
      new.peso_final_total_kg, new.lote_id, new.data, new.data_validade, new.armazenamento);
  else
    delete from public.estoque_movimentos where origem = 'abates' and origem_id = new.id;
  end if;
  return new;
end $$;
create trigger abate_auto after insert or update on public.abates for each row execute function public.trg_abate_auto();
create trigger abate_auto_del before delete on public.abates for each row execute function public.trg_abate_auto();

-- venda -> saída de estoque + receita
create or replace function public.trg_venda_auto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.drop_lancamento('vendas', old.id);
    delete from public.estoque_movimentos where origem = 'vendas' and origem_id = old.id;
    return old;
  end if;
  perform public.sync_estoque_origem('vendas', new.id, new.data, new.produto_id, 'saida', new.quantidade,
    new.peso_total_kg, new.lote_id, null, null, null);
  perform public.sync_lancamento('vendas', new.id, 'receita', 'Venda de frangos', 'Venda #' || new.numero,
    new.valor_total, new.data, case when new.forma_pagamento = 'a_prazo' then new.vencimento end,
    new.pago, new.lote_id, null, new.cliente_id);
  return new;
end $$;
create trigger venda_auto after insert or update on public.vendas for each row execute function public.trg_venda_auto();
create trigger venda_auto_del before delete on public.vendas for each row execute function public.trg_venda_auto();

-- lançamentos automáticos: usuário só altera situação de pagamento/anexo; baixa propaga à origem
create or replace function public.lanc_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('granja.sync', true), '0') = '1' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    if old.origem is not null then
      raise exception 'Lançamento gerado automaticamente por "%": exclua ou altere o registro de origem.', old.origem using errcode = 'P0001';
    end if;
    return old;
  end if;
  if old.origem is not null then
    new.tipo := old.tipo; new.categoria := old.categoria; new.descricao := old.descricao; new.valor := old.valor;
    new.data := old.data; new.vencimento := old.vencimento; new.lote_id := old.lote_id; new.fornecedor_id := old.fornecedor_id;
    new.cliente_id := old.cliente_id; new.origem := old.origem; new.origem_id := old.origem_id;
  end if;
  if new.pago and new.data_pagamento is null then new.data_pagamento := current_date; end if;
  if not new.pago then new.data_pagamento := null; end if;
  return new;
end $$;
create trigger lanc_guard before update or delete on public.lancamentos for each row execute function public.lanc_guard();

create or replace function public.lanc_propaga() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('granja.sync', true), '0') = '1' or new.pago is not distinct from old.pago then return new; end if;
  perform set_config('granja.sync', '1', true);
  if new.origem = 'vendas' then update public.vendas set pago = new.pago where id = new.origem_id;
  elsif new.origem = 'racao_compras' then update public.racao_compras set pago = new.pago where id = new.origem_id;
  end if;
  perform set_config('granja.sync', '0', true);
  return new;
end $$;
create trigger lanc_propaga after update on public.lancamentos for each row execute function public.lanc_propaga();

-- quando a baixa vem pela venda/compra e o lançamento já existe, sync_lancamento mantém pago coerente.

-- ============ VIEWS (security_invoker: respeitam RLS de quem consulta) ============
create view public.v_racao_preco_medio with (security_invoker = on) as
  select tipo, sum(valor_total) / nullif(sum(quantidade_kg), 0) as preco_medio_kg from public.racao_compras group by tipo;

create view public.v_racao_saldo with (security_invoker = on) as
  select t.tipo,
    coalesce(c.comprado, 0) as comprado_kg, coalesce(u.consumido, 0) as consumido_kg,
    coalesce(c.comprado, 0) - coalesce(u.consumido, 0) as saldo_kg
  from (select tipo from public.racao_compras union select tipo from public.racao_consumo) t
  left join (select tipo, sum(quantidade_kg) comprado from public.racao_compras group by tipo) c using (tipo)
  left join (select tipo, sum(quantidade_kg) consumido from public.racao_consumo group by tipo) u using (tipo);

create view public.v_estoque_produtos with (security_invoker = on) as
  select p.id as produto_id, p.nome, p.categoria,
    coalesce(sum(case when m.tipo in ('entrada','ajuste') then m.quantidade else -m.quantidade end), 0) as quantidade,
    coalesce(sum(case when m.tipo in ('entrada','ajuste') then m.peso_kg else -m.peso_kg end), 0) as peso_kg
  from public.produtos p left join public.estoque_movimentos m on m.produto_id = p.id
  where p.ativo group by p.id, p.nome, p.categoria;

create view public.v_lotes_resumo with (security_invoker = on) as
with mort as (select lote_id, sum(quantidade) as mortos from public.mortalidade group by lote_id),
     aba as (select lote_id, sum(aves_encaminhadas) as encaminhadas, sum(aves_abatidas) as abatidas, sum(perdas) as perdas,
                    sum(peso_final_total_kg) as peso_produzido from public.abates group by lote_id),
     racao as (select c.lote_id, sum(c.quantidade_kg) as racao_kg, sum(c.quantidade_kg * coalesce(pm.preco_medio_kg, 0)) as racao_custo
               from public.racao_consumo c left join public.v_racao_preco_medio pm on pm.tipo = c.tipo group by c.lote_id),
     peso as (select distinct on (lote_id) lote_id, peso_medio_kg, data as data_pesagem from public.pesagens order by lote_id, data desc, created_at desc),
     desp as (select lote_id, sum(valor) as despesas from public.lancamentos where tipo = 'despesa' and categoria <> 'Ração' group by lote_id),
     rec as (select lote_id, sum(valor) as receita from public.lancamentos where tipo = 'receita' group by lote_id)
select l.id, l.nome, l.data_entrada, l.fornecedor_id, l.valor_unitario, l.idade_inicial_dias, l.observacoes, l.created_at, l.quantidade as comprados, l.status, l.galpao, l.linhagem, l.previsao_comercializacao,
  l.valor_total as valor_compra,
  coalesce(m.mortos, 0) as mortos,
  coalesce(a.encaminhadas, 0) as abatidas_encaminhadas,
  l.quantidade - coalesce(m.mortos, 0) - coalesce(a.encaminhadas, 0) as vivas,
  round(100.0 * coalesce(m.mortos, 0) / l.quantidade, 2) as mortalidade_pct,
  coalesce(r.racao_kg, 0) as racao_kg,
  coalesce(r.racao_custo, 0) as custo_racao,
  p.peso_medio_kg as ultimo_peso_medio, p.data_pesagem as ultima_pesagem,
  coalesce(a.abatidas, 0) as aves_abatidas, coalesce(a.perdas, 0) as perdas_abate,
  coalesce(a.peso_produzido, 0) as peso_produzido_kg,
  -- custo total = lançamentos do lote (pintinhos, vacinas, abate, mão de obra...) + ração consumida a preço médio
  round(coalesce(d.despesas, 0) + coalesce(r.racao_custo, 0), 2) as custo_total,
  round((coalesce(d.despesas, 0) + coalesce(r.racao_custo, 0)) / nullif(case when coalesce(a.abatidas, 0) > 0 then a.abatidas else l.quantidade end, 0), 4) as custo_por_ave,
  round((coalesce(d.despesas, 0) + coalesce(r.racao_custo, 0)) / nullif(a.peso_produzido, 0), 4) as custo_por_kg,
  coalesce(rc.receita, 0) as receita,
  round(coalesce(rc.receita, 0) - coalesce(d.despesas, 0) - coalesce(r.racao_custo, 0), 2) as resultado,
  round(100.0 * (coalesce(rc.receita, 0) - coalesce(d.despesas, 0) - coalesce(r.racao_custo, 0)) / nullif(rc.receita, 0), 2) as margem_pct
from public.lotes l
left join mort m on m.lote_id = l.id left join aba a on a.lote_id = l.id left join racao r on r.lote_id = l.id
left join peso p on p.lote_id = l.id left join desp d on d.lote_id = l.id left join rec rc on rc.lote_id = l.id;

create view public.v_clientes_resumo with (security_invoker = on) as
  select c.*, coalesce(sum(v.valor_total), 0) as total_comprado,
         coalesce(sum(v.valor_total) filter (where not v.pago), 0) as valor_pendente,
         count(v.id) as pedidos
  from public.clientes c left join public.vendas v on v.cliente_id = c.id group by c.id;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.configuracoes enable row level security;
alter table public.categorias enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_sel on public.profiles for select to authenticated using (id = auth.uid() or public.is_manager());
create policy profiles_upd on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy cfg_sel on public.configuracoes for select to authenticated using (true);
create policy cfg_upd on public.configuracoes for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy cat_sel on public.categorias for select to authenticated using (public.my_role() is not null);
create policy cat_all on public.categorias for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy audit_sel on public.audit_log for select to authenticated using (public.is_manager());

-- tabela, módulo exigido para escrever, leitura: 'todos' (qualquer usuário ativo) ou módulos específicos
do $$
declare r record; leitura text;
begin
  for r in select * from (values
    ('lotes','lotes','ativos'),('mortalidade','mortalidade','ativos'),('racao_compras','racao','ativos'),
    ('racao_consumo','racao','ativos'),('pesagens','pesagem','ativos'),('sanidade','sanidade','ativos'),
    ('abates','abate','ativos'),('estoque_movimentos','estoque','ativos'),('produtos','estoque','ativos'),
    ('fornecedores','fornecedores','ativos'),
    ('clientes','clientes','can_module(''clientes'') or public.can_module(''vendas'')'),
    ('vendas','vendas','can_module(''vendas'')'),
    ('lancamentos','financeiro','can_module(''financeiro'')')
  ) as t(tabela, modulo, leitura) loop
    execute format('alter table public.%I enable row level security', r.tabela);
    leitura := case when r.leitura = 'ativos' then 'public.my_role() is not null' else 'public.' || r.leitura end;
    execute format('create policy %I on public.%I for select to authenticated using (%s)', r.tabela || '_sel', r.tabela, leitura);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_module(%L))', r.tabela || '_ins', r.tabela, r.modulo);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_module(%L)) with check (public.can_module(%L))', r.tabela || '_upd', r.tabela, r.modulo, r.modulo);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_manager())', r.tabela || '_del', r.tabela);
  end loop;
end $$;

-- permissões de tabela (RLS faz o controle fino); anon sem acesso
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke delete on public.configuracoes from authenticated;
-- Funções SECURITY DEFINER não podem ser chamadas diretamente pela API (RPC): só os helpers de permissão.
-- Triggers continuam funcionando (não exigem EXECUTE do usuário).
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_role(), public.is_admin(), public.is_manager(), public.can_module(text) to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- Bucket privado para comprovantes e documentos dos lançamentos.
insert into storage.buckets (id, name, public) values ('comprovantes', 'comprovantes', false) on conflict (id) do nothing;
create policy comprovantes_sel on storage.objects for select to authenticated using (bucket_id = 'comprovantes' and public.can_module('financeiro'));
create policy comprovantes_ins on storage.objects for insert to authenticated with check (bucket_id = 'comprovantes' and public.can_module('financeiro'));
create policy comprovantes_del on storage.objects for delete to authenticated using (bucket_id = 'comprovantes' and public.is_manager());

-- Bucket público para o logotipo da granja (somente administrador escreve).
insert into storage.buckets (id, name, public) values ('logo', 'logo', true) on conflict (id) do nothing;
create policy logo_ins on storage.objects for insert to authenticated with check (bucket_id = 'logo' and public.is_admin());
create policy logo_upd on storage.objects for update to authenticated using (bucket_id = 'logo' and public.is_admin());
