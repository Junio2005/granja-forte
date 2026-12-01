# GRANJA FORTE — Gestão Avícola Inteligente

Sistema de gestão de granja de frango caipirão: lotes, mortalidade, ração, pesagem, sanidade, abate, estoque, clientes, vendas, financeiro, custo de produção, fornecedores, relatórios (PDF/Excel), alertas, usuários e configurações.
Stack: Vite + React + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage, RLS). Compatível com Lovable.

**App publicado:** https://granja-forte.vercel.app/ (Vercel, a cada push na `main`)

## Como colocar no ar
1. Crie um projeto no Supabase e aplique as migrações de `supabase/migrations/` em ordem (SQL Editor ou `supabase db push`).
2. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (chave publishable; nunca use a `service_role`).
3. `npm install && npm run dev` (ou publique no Lovable/Vercel com as mesmas variáveis).
4. Crie a primeira conta pela tela de login: ela vira **Administrador**. Novos cadastros ficam pendentes até o administrador liberar em *Usuários*.
5. Em Supabase → Auth, ajuste a confirmação de e-mail conforme preferir.

## Onde está cada regra
- **Banco (fonte da verdade):** `supabase/migrations/`
  - `…01` tabelas, perfis, histórico de alterações (`audit_log`), categorias editáveis.
  - `…02` cálculos e integridade: aves vivas, saldo de ração, estoque, bloqueio de venda acima do estoque, lançamentos financeiros automáticos (pintinhos, ração, sanidade, abate, vendas), views de lote/estoque/clientes e políticas RLS.
  - `…03` buckets de comprovantes (privado) e logotipo.
- **Cálculos do painel e alertas:** `src/lib/calc.ts` (funções puras, testadas).
- **Telas CRUD:** `src/modules/configs.tsx` descreve campos/colunas; `CrudPage.tsx` renderiza. Para um novo módulo, crie a tabela + config + rota.

## Permissões
Administrador: tudo. Gerente: todos os módulos, exclusão e histórico, sem usuários/configurações. Funcionário: grava só nos módulos liberados; lê dados operacionais, mas não vê financeiro, vendas, clientes nem histórico sem permissão. Exclusões: apenas administrador/gerente.

## Regras de negócio importantes
- Lançamentos gerados automaticamente (marcados "auto") só mudam pela origem; no Financeiro só se dá baixa/anexa comprovante.
- Custo do lote = lançamentos vinculados ao lote + ração consumida × preço médio de compra. Vincule energia, mão de obra etc. ao lote para custo real.
- Peso "pronto para comercializar" usa o peso alvo configurado.
- Nenhum dado de negócio fica no navegador; só a sessão do Supabase Auth.

## Testes
- `npm test` — cálculos do painel/alertas.
- `bash scripts-test.sh` — aplica as migrações em um Postgres local descartável e executa `tests/db/test.sql` (cálculos, estoque, RLS, auditoria). Exige PostgreSQL 16 instalado e o usuário `postgres`.
