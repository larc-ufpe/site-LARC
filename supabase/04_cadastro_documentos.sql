-- Rode depois do supabase_v2.sql. Cadastro com aprovação, dados dos membros, documentos internos privados.

-- 1) Aprovação de membros (quem já existe hoje fica aprovado só na primeira execução)
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='aprovado') then
    alter table public.profiles add column aprovado boolean not null default false;
    update public.profiles set aprovado = true;
  end if;
end $$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid() and (aprovado or role = 'admin')) $$;

-- 2) Dados cadastrais (visíveis só para a própria pessoa e para a diretoria)
create table if not exists public.member_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text, full_name text, phone text, course text, period text, team text,
  notify_email boolean not null default false,
  notify_phone boolean not null default false,
  updated_at timestamptz default now());
alter table public.member_details enable row level security;
grant select, insert, update on public.member_details to authenticated;
drop policy if exists det_ler on public.member_details;
create policy det_ler on public.member_details for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists det_inserir on public.member_details;
create policy det_inserir on public.member_details for insert to authenticated with check (user_id = auth.uid());
drop policy if exists det_editar on public.member_details;
create policy det_editar on public.member_details for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists det_admin on public.member_details;
create policy det_admin on public.member_details for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.member_details (user_id, email, full_name)
select u.id, u.email, p.name from auth.users u join public.profiles p on p.id = u.id on conflict do nothing;

-- Novo usuário: cria perfil (sem aprovação) e copia os dados do formulário de cadastro
create or replace function public.novo_perfil() returns trigger
language plpgsql security definer set search_path = public as
$$ declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1)), 120))
  on conflict do nothing;
  insert into public.member_details (user_id, email, full_name, phone, course, period, team, notify_email, notify_phone)
  values (new.id, new.email, left(m->>'full_name',120), left(m->>'phone',30), left(m->>'course',120), left(m->>'period',40), left(m->>'team',40),
          coalesce((m->>'notify_email') = 'true', false), coalesce((m->>'notify_phone') = 'true', false))
  on conflict do nothing;
  return new;
end $$;

-- O nome completo informado passa a ser o nome usado no portal
create or replace function public.sync_nome() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  if coalesce(new.full_name,'') <> '' then update public.profiles set name = new.full_name where id = new.user_id; end if;
  return new;
end $$;
revoke execute on function public.sync_nome() from public, anon, authenticated;
drop trigger if exists ao_salvar_detalhes on public.member_details;
create trigger ao_salvar_detalhes after insert or update of full_name on public.member_details for each row execute function public.sync_nome();

-- 3) Portal só para membros aprovados
drop policy if exists perfis_ler on public.profiles;
create policy perfis_ler on public.profiles for select to authenticated using (id = auth.uid() or public.is_member());

do $$ declare t text; begin
  foreach t in array array['kanban_tasks','meetings','okr_atividades'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop policy if exists escrever on public.%I', t);
    execute format('drop policy if exists okr_todos on public.%I', t);
    execute format('drop policy if exists membros on public.%I', t);
    execute format('create policy membros on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
  end loop;
  foreach t in array array['okrs','member_availability'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop policy if exists escrever on public.%I', t);
    execute format('drop policy if exists disp_propria on public.%I', t);
  end loop;
end $$;

drop policy if exists ler on public.announcements;
create policy ler on public.announcements for select to authenticated using (public.is_member());
drop policy if exists aviso_novo on public.announcements;
create policy aviso_novo on public.announcements for insert to authenticated with check (author_id = auth.uid() and public.is_member());
drop policy if exists oficial_ler on public.availability_official;
create policy oficial_ler on public.availability_official for select to authenticated using (public.is_member());
drop policy if exists sub_enviar on public.availability_submissions;
create policy sub_enviar on public.availability_submissions for insert to authenticated with check (user_id = auth.uid() and status = 'pendente' and public.is_member());

-- 4) Documentos internos (bucket privado INTERNO, link temporário ao abrir)
create table if not exists public.internal_docs (
  id bigint generated by default as identity primary key,
  title text not null, category text not null default 'Outros', file_path text not null,
  created_at timestamptz default now(), uploaded_by uuid default auth.uid());
alter table public.internal_docs enable row level security;
grant select, insert, update, delete on public.internal_docs to authenticated;
drop policy if exists docs_ler on public.internal_docs;
create policy docs_ler on public.internal_docs for select to authenticated using (public.is_member());
drop policy if exists docs_admin on public.internal_docs;
create policy docs_admin on public.internal_docs for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public) values ('INTERNO', 'INTERNO', false) on conflict (id) do update set public = false;
drop policy if exists interno_ler on storage.objects;
create policy interno_ler on storage.objects for select to authenticated using (bucket_id = 'INTERNO' and public.is_member());
drop policy if exists interno_inserir on storage.objects;
create policy interno_inserir on storage.objects for insert to authenticated with check (bucket_id = 'INTERNO' and public.is_admin());
drop policy if exists interno_editar on storage.objects;
create policy interno_editar on storage.objects for update to authenticated using (bucket_id = 'INTERNO' and public.is_admin());
drop policy if exists interno_apagar on storage.objects;
create policy interno_apagar on storage.objects for delete to authenticated using (bucket_id = 'INTERNO' and public.is_admin());
