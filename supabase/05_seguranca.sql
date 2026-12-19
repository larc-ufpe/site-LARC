-- Bloco 1: segurança e continuidade. Rode depois dos SQL anteriores (precisa de is_admin e is_member).

-- 1) Documentos: visibilidade garantida no banco (quem não é membro só vê os públicos)
alter table public.documents add column if not exists audience text default 'publico';
update public.documents set audience = 'publico' where audience is null;
alter table public.documents alter column audience set default 'publico';
alter table public.documents alter column audience set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'documents_audience_check') then
    alter table public.documents add constraint documents_audience_check check (audience in ('publico','participante'));
  end if;
end $$;
drop policy if exists larc_read on public.documents;
create policy larc_read on public.documents for select using (audience = 'publico' or public.is_member());

-- 2) Cargo da direção único (regra também no banco)
do $$ begin
  create unique index if not exists team_cargo_unico on public.team (lower(role)) where coalesce(role, '') <> '';
exception when others then
  raise notice 'Índice de cargo único não criado (há cargos repetidos?): %', sqlerrm;
end $$;

-- 3) Limites de tamanho e tipo de arquivo nos buckets
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/gif','application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword','application/vnd.ms-powerpoint'] where id = 'LIGA';
update storage.buckets set file_size_limit = 20971520, allowed_mime_types = array[
  'application/pdf','image/jpeg','image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword'] where id = 'INTERNO';

-- 4) Reuniões e tarefas: todos os membros leem, criam e editam; só o autor ou o admin apaga
alter table public.kanban_tasks add column if not exists created_by uuid default auth.uid() references auth.users(id) on delete set null;
alter table public.meetings add column if not exists created_by uuid default auth.uid() references auth.users(id) on delete set null;
do $$ declare t text; begin
  foreach t in array array['kanban_tasks','meetings'] loop
    execute format('drop policy if exists membros on public.%I', t);
    execute format('drop policy if exists m_ler on public.%I', t);
    execute format('drop policy if exists m_inserir on public.%I', t);
    execute format('drop policy if exists m_editar on public.%I', t);
    execute format('drop policy if exists m_apagar on public.%I', t);
    execute format('create policy m_ler on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy m_inserir on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy m_editar on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy m_apagar on public.%I for delete to authenticated using (public.is_member() and (created_by = auth.uid() or public.is_admin()))', t);
  end loop;
end $$;

-- 5) Consentimento (LGPD) registrado no cadastro
alter table public.member_details add column if not exists consent_at timestamptz;
alter table public.member_details add column if not exists consent_version text;

create or replace function public.novo_perfil() returns trigger
language plpgsql security definer set search_path = public as
$$ declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1)), 120))
  on conflict do nothing;
  insert into public.member_details (user_id, email, full_name, phone, course, period, team, notify_email, notify_phone, consent_at, consent_version)
  values (new.id, new.email, left(m->>'full_name',120), left(m->>'phone',30), left(m->>'course',120), left(m->>'period',40), left(m->>'team',40),
          coalesce((m->>'notify_email') = 'true', false), coalesce((m->>'notify_phone') = 'true', false),
          case when m->>'consent' = 'true' then now() end,
          case when m->>'consent' = 'true' then left(coalesce(m->>'consent_version',''), 20) end)
  on conflict do nothing;
  return new;
end $$;

-- 6) O membro pode excluir a própria conta (não vale para o único admin)
create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Não autenticado.'; end if;
  if public.is_admin() and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'Você é o único admin. Promova outra pessoa antes de excluir sua conta.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;

-- 7) Cadastros pendentes há mais de 30 dias são apagados toda segunda-feira
create or replace function public.limpar_cadastros_parados() returns integer
language plpgsql security definer set search_path = public as
$$ declare n integer;
begin
  delete from auth.users u using public.profiles p
  where p.id = u.id and p.aprovado = false and p.role <> 'admin' and u.created_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.limpar_cadastros_parados() from public, anon, authenticated;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('limpar-cadastros-parados', '0 6 * * 1', 'select public.limpar_cadastros_parados()');
exception when others then
  raise notice 'pg_cron indisponível. Ative em Database > Extensions e rode de novo. %', sqlerrm;
end $$;
