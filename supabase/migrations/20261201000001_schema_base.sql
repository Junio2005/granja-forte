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
