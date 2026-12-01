-- Bucket privado para comprovantes e documentos dos lançamentos.
insert into storage.buckets (id, name, public) values ('comprovantes', 'comprovantes', false) on conflict (id) do nothing;
create policy comprovantes_sel on storage.objects for select to authenticated using (bucket_id = 'comprovantes' and public.can_module('financeiro'));
create policy comprovantes_ins on storage.objects for insert to authenticated with check (bucket_id = 'comprovantes' and public.can_module('financeiro'));
create policy comprovantes_del on storage.objects for delete to authenticated using (bucket_id = 'comprovantes' and public.is_manager());

-- Bucket público para o logotipo da granja (somente administrador escreve).
insert into storage.buckets (id, name, public) values ('logo', 'logo', true) on conflict (id) do nothing;
create policy logo_ins on storage.objects for insert to authenticated with check (bucket_id = 'logo' and public.is_admin());
create policy logo_upd on storage.objects for update to authenticated using (bucket_id = 'logo' and public.is_admin());
