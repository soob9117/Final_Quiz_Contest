-- db/schema.sql: 공정한 온라인 퀴즈 대회 앱의 DB 정의(qz_ 테이블 7개)
-- 2026-12-13 밤(KST) Supabase MCP로 실제 DB를 읽어(읽기만, 바꾼 것 없음) SQL로 내보냄.
--   테이블·열: pg_attribute, 제약: pg_get_constraintdef, 인덱스: pg_indexes, 정책: pg_policies,
--   권한: information_schema.role_table_grants·column_privileges, 함수: pg_get_functiondef, 트리거: pg_get_triggerdef
--   함수 본문은 DB의 md5(prosrc)와 같은 것을 확인한 supabase/migrations/ 파일의 본문을 씀(주석 포함).
-- 원격 마이그레이션 기록: qz_tables, qz_private_triggers, qz_grants_rls, qz_rpc, qz_hook_before_user_created(5개).
-- Auth 훅 등록(Before User Created)과 로그인 공급자 설정은 DB가 아니라 Supabase 대시보드 설정이라 이 파일에 없음.
-- 비밀 값(키, 비밀번호)은 이 파일에 없음.

-- 1. 스키마: 응시자가 부를 수 없는 검사 함수를 두는 private 스키마
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 2. 테이블
create table public.qz_profiles (
  user_id uuid default auth.uid() not null,
  display_name text not null,
  role text not null,
  created_at timestamp with time zone default now() not null
);

create table public.qz_contests (
  id uuid default gen_random_uuid() not null,
  setter_id uuid default auth.uid() not null,
  title text not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  created_at timestamp with time zone default now() not null
);

create table public.qz_contest_sources (
  contest_id uuid not null,
  setter_id uuid default auth.uid() not null,
  source_text text not null,
  updated_at timestamp with time zone default now() not null
);

create table public.qz_questions (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  setter_id uuid default auth.uid() not null,
  body text not null,
  choices text[] not null,
  correct_choice smallint not null,
  approved boolean default false not null,
  criterion text default ''::text not null,
  evidence text default ''::text not null,
  evidence_source text default ''::text not null,
  origin text default 'manual'::text not null,
  created_at timestamp with time zone default now() not null,
  approved_at timestamp with time zone
);

create table public.qz_attempts (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  player_id uuid default auth.uid() not null,
  started_at timestamp with time zone default now() not null,
  submitted_at timestamp with time zone,
  score integer,
  is_late boolean,
  leave_count integer default 0 not null
);

create table public.qz_attempt_questions (
  attempt_id uuid not null,
  question_id uuid not null,
  "position" smallint not null,
  choice_order smallint[] not null
);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint not null
);

-- 3. 제약(기본 키·유일·검사 먼저, 외래 키는 뒤에)
alter table public.qz_profiles add constraint qz_profiles_display_name_check CHECK ((((char_length(display_name) >= 1) AND (char_length(display_name) <= 50)) AND (btrim(display_name) <> ''::text)));
alter table public.qz_profiles add constraint qz_profiles_pkey PRIMARY KEY (user_id);
alter table public.qz_profiles add constraint qz_profiles_role_check CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text])));
alter table public.qz_contests add constraint qz_contests_duration CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval)));
alter table public.qz_contests add constraint qz_contests_pkey PRIMARY KEY (id);
alter table public.qz_contests add constraint qz_contests_title_check CHECK ((((char_length(title) >= 1) AND (char_length(title) <= 100)) AND (btrim(title) <> ''::text)));
alter table public.qz_contest_sources add constraint qz_contest_sources_pkey PRIMARY KEY (contest_id);
alter table public.qz_contest_sources add constraint qz_contest_sources_source_text_check CHECK ((char_length(source_text) <= 20000));
alter table public.qz_questions add constraint qz_questions_body_check CHECK ((((char_length(body) >= 1) AND (char_length(body) <= 1000)) AND (body ~ '\S'::text)));
alter table public.qz_questions add constraint qz_questions_choices CHECK (((cardinality(choices) = 4) AND (array_ndims(choices) = 1) AND (array_lower(choices, 1) = 1) AND (array_length(choices, 1) = 4) AND (array_position(choices, NULL::text) IS NULL) AND ((char_length(choices[1]) >= 1) AND (char_length(choices[1]) <= 300)) AND ((char_length(choices[2]) >= 1) AND (char_length(choices[2]) <= 300)) AND ((char_length(choices[3]) >= 1) AND (char_length(choices[3]) <= 300)) AND ((char_length(choices[4]) >= 1) AND (char_length(choices[4]) <= 300))));
alter table public.qz_questions add constraint qz_questions_correct_choice_check CHECK (((correct_choice >= 1) AND (correct_choice <= 4)));
alter table public.qz_questions add constraint qz_questions_criterion_check CHECK ((char_length(criterion) <= 500));
alter table public.qz_questions add constraint qz_questions_evidence_check CHECK ((char_length(evidence) <= 1000));
alter table public.qz_questions add constraint qz_questions_evidence_source_check CHECK ((char_length(evidence_source) <= 500));
alter table public.qz_questions add constraint qz_questions_origin_check CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text])));
alter table public.qz_questions add constraint qz_questions_pkey PRIMARY KEY (id);
alter table public.qz_attempts add constraint qz_attempts_leave_count_check CHECK ((leave_count >= 0));
alter table public.qz_attempts add constraint qz_attempts_once UNIQUE (contest_id, player_id);
alter table public.qz_attempts add constraint qz_attempts_pkey PRIMARY KEY (id);
alter table public.qz_attempts add constraint qz_attempts_score_check CHECK ((score >= 0));
alter table public.qz_attempts add constraint qz_attempts_submit_after_start CHECK (((submitted_at IS NULL) OR (submitted_at >= started_at)));
alter table public.qz_attempts add constraint qz_attempts_submit_fields CHECK ((((submitted_at IS NULL) = (score IS NULL)) AND ((submitted_at IS NULL) = (is_late IS NULL))));
alter table public.qz_attempt_questions add constraint qz_attempt_questions_choice_order_check CHECK (((array_ndims(choice_order) = 1) AND (array_lower(choice_order, 1) = 1) AND (array_length(choice_order, 1) = 4) AND (choice_order @> '{1,2,3,4}'::smallint[]) AND (choice_order <@ '{1,2,3,4}'::smallint[])));
alter table public.qz_attempt_questions add constraint qz_attempt_questions_pkey PRIMARY KEY (attempt_id, question_id);
alter table public.qz_attempt_questions add constraint qz_attempt_questions_position UNIQUE (attempt_id, "position");
alter table public.qz_attempt_questions add constraint qz_attempt_questions_position_check CHECK ((("position" >= 1) AND ("position" <= 20)));
alter table public.qz_responses add constraint qz_responses_choice_check CHECK (((choice >= 1) AND (choice <= 4)));
alter table public.qz_responses add constraint qz_responses_pkey PRIMARY KEY (attempt_id, question_id);
alter table public.qz_profiles add constraint qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.qz_contests add constraint qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES public.qz_profiles(user_id);
alter table public.qz_contest_sources add constraint qz_contest_sources_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES public.qz_contests(id);
alter table public.qz_contest_sources add constraint qz_contest_sources_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES public.qz_profiles(user_id);
alter table public.qz_questions add constraint qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES public.qz_contests(id);
alter table public.qz_questions add constraint qz_questions_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES public.qz_profiles(user_id);
alter table public.qz_attempts add constraint qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES public.qz_contests(id);
alter table public.qz_attempts add constraint qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES public.qz_profiles(user_id);
alter table public.qz_attempt_questions add constraint qz_attempt_questions_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.qz_attempts(id);
alter table public.qz_attempt_questions add constraint qz_attempt_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.qz_questions(id);
alter table public.qz_responses add constraint qz_responses_attempt_id_question_id_fkey FOREIGN KEY (attempt_id, question_id) REFERENCES public.qz_attempt_questions(attempt_id, question_id);

-- 4. 인덱스(외래 키 열)
CREATE INDEX qz_attempt_questions_question_id_idx ON public.qz_attempt_questions USING btree (question_id);
CREATE INDEX qz_attempts_player_id_idx ON public.qz_attempts USING btree (player_id);
CREATE INDEX qz_contest_sources_setter_id_idx ON public.qz_contest_sources USING btree (setter_id);
CREATE INDEX qz_contests_setter_id_idx ON public.qz_contests USING btree (setter_id);
CREATE INDEX qz_questions_contest_id_idx ON public.qz_questions USING btree (contest_id);
CREATE INDEX qz_questions_setter_id_idx ON public.qz_questions USING btree (setter_id);

-- 5. 함수(private: 트리거·검사 함수, public: 앱이 부르는 RPC와 Auth 훅)
CREATE OR REPLACE FUNCTION private.qz_my_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.role from public.qz_profiles p where p.user_id = auth.uid();
$function$;
revoke all on function private.qz_my_role() from public, anon, authenticated, service_role;
grant execute on function private.qz_my_role() to authenticated;

CREATE OR REPLACE FUNCTION private.qz_norm(p_text text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
$function$;
revoke all on function private.qz_norm(text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_question_violations(q public.qz_questions, p_source text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_result text[] := '{}';
  v_all    text;
  v_ev     text;
begin
  -- 최상급 표현이 있으면 판단 기준 필요 [R-59, D-07]
  v_all := q.body || ' ' || array_to_string(q.choices, ' ');
  if (strpos(v_all, '가장') > 0 or strpos(v_all, '최초') > 0 or strpos(v_all, '최고') > 0
      or strpos(v_all, '제일') > 0 or strpos(v_all, '최대') > 0 or strpos(v_all, '최소') > 0)
     and regexp_replace(q.criterion, '\s', '', 'g') = '' then
    v_result := array_append(v_result, '최상급 표현에는 판단 기준 필요');
  end if;

  -- 근거 문장이 자료에 그대로 있어야 함 [R-60, D-08]
  v_ev := private.qz_norm(q.evidence);
  if v_ev = '' then
    v_result := array_append(v_result, '근거 문장 필요');
  elsif strpos(private.qz_norm(p_source), v_ev) = 0 then
    v_result := array_append(v_result, '근거 문장이 자료에 없음');
  end if;

  -- 근거의 출처 [R-61, D-10]
  if regexp_replace(q.evidence_source, '\s', '', 'g') = '' then
    v_result := array_append(v_result, '근거 출처 필요');
  end if;

  -- 선택지 중복 [R-62, D-09]
  if (select count(distinct lower(btrim(x))) from unnest(q.choices) as x) < 4 then
    v_result := array_append(v_result, '선택지가 서로 달라야 함');
  end if;

  return v_result;
end;
$function$;
revoke all on function private.qz_question_violations(public.qz_questions, text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_profiles_lock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.user_id <> old.user_id or new.role <> old.role then
    raise exception '막힘: 역할은 바꿀 수 없음';
  end if;
  return new;
end;
$function$;
revoke all on function private.qz_profiles_lock() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_contests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if new.starts_at < now() - interval '2 minutes' then
      raise exception '막힘: 시작 시각이 이미 지남';
    end if;
    return new;
  end if;

  -- update
  if old.starts_at <= now() then
    raise exception '막힘: 시작한 대회는 바꿀 수 없음';
  end if;
  if new.id <> old.id or new.setter_id <> old.setter_id or new.created_at <> old.created_at then
    raise exception '막힘: 대회의 출제자는 바꿀 수 없음';
  end if;
  if new.starts_at <> old.starts_at and new.starts_at < now() - interval '2 minutes' then
    raise exception '막힘: 시작 시각이 이미 지남';
  end if;
  return new;
end;
$function$;
revoke all on function private.qz_contests_guard() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_sources_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_contest public.qz_contests;
  v_q       public.qz_questions;
begin
  if tg_op = 'UPDATE' then
    if new.contest_id <> old.contest_id or new.setter_id <> old.setter_id then
      raise exception '막힘: 자료의 대회·출제자는 바꿀 수 없음';
    end if;
    -- 같은 자료 재저장은 항상 성공 [D-23]
    if new.source_text = old.source_text then
      return new;
    end if;
  end if;

  select c.* into v_contest from public.qz_contests c where c.id = new.contest_id;
  if not found then
    raise exception '막힘: 대회가 없음';
  end if;
  if now() >= v_contest.starts_at then
    raise exception '막힘: 시작한 대회의 자료는 바꿀 수 없음';
  end if;
  if new.setter_id <> v_contest.setter_id then
    raise exception '막힘: 자기 대회의 자료만 저장할 수 있음';
  end if;

  if tg_op = 'UPDATE' then
    for v_q in
      select q.* from public.qz_questions q where q.contest_id = new.contest_id and q.approved
    loop
      if strpos(private.qz_norm(new.source_text), private.qz_norm(v_q.evidence)) = 0 then
        raise exception '막힘: 승인한 문항의 근거 문장이 새 자료에 없음';
      end if;
    end loop;
    new.updated_at := now();
  end if;
  return new;
end;
$function$;
revoke all on function private.qz_sources_guard() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_questions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_contest    public.qz_contests;
  v_violations text[];
begin
  if tg_op = 'DELETE' then
    select c.* into v_contest from public.qz_contests c where c.id = old.contest_id;
    if now() >= v_contest.starts_at then
      raise exception '막힘: 시작한 대회의 문항은 지울 수 없음';
    end if;
    if old.approved then
      raise exception '막힘: 승인한 문항은 지울 수 없음';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and (new.id <> old.id or new.contest_id <> old.contest_id or new.setter_id <> old.setter_id) then
    raise exception '막힘: 문항의 대회·출제자는 바꿀 수 없음';
  end if;

  select c.* into v_contest from public.qz_contests c where c.id = new.contest_id;
  if not found then
    raise exception '막힘: 대회가 없음';
  end if;
  if now() >= v_contest.starts_at then
    raise exception '막힘: 시작한 대회의 문항은 바꿀 수 없음';
  end if;
  if new.setter_id <> v_contest.setter_id then
    raise exception '막힘: 자기 대회에만 문항을 넣을 수 있음';
  end if;

  if tg_op = 'INSERT' then
    if new.approved then
      raise exception '막힘: 문항은 초안으로만 넣을 수 있음';
    end if;
    return new;
  end if;

  -- update
  if old.approved then
    raise exception '막힘: 승인한 문항은 바꿀 수 없음';
  end if;
  if new.approved then
    v_violations := private.qz_question_violations(
      new,
      (select s.source_text from public.qz_contest_sources s where s.contest_id = new.contest_id)
    );
    if cardinality(v_violations) > 0 then
      raise exception '막힘: %', array_to_string(v_violations, ', ');
    end if;
  end if;
  return new;
end;
$function$;
revoke all on function private.qz_questions_guard() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_attempts_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.id <> old.id or new.contest_id <> old.contest_id or new.player_id <> old.player_id
     or new.started_at <> old.started_at then
    raise exception '막힘: 응시의 대회·응시자·시작 시각은 바꿀 수 없음';
  end if;
  if new.leave_count < old.leave_count then
    raise exception '막힘: 화면 이탈 횟수는 줄일 수 없음';
  end if;
  if old.submitted_at is not null and (
       new.submitted_at is distinct from old.submitted_at
       or new.score is distinct from old.score
       or new.is_late is distinct from old.is_late
       or new.leave_count is distinct from old.leave_count) then
    raise exception '막힘: 제출한 응시는 바꿀 수 없음';
  end if;
  return new;
end;
$function$;
revoke all on function private.qz_attempts_guard() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_responses_lock()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception '막힘: 제출한 답안은 바꿀 수 없음';
end;
$function$;
revoke all on function private.qz_responses_lock() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.qz_attempt_questions_lock()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception '막힘: 섞은 순서는 바꿀 수 없음';
end;
$function$;
revoke all on function private.qz_attempt_questions_lock() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.qz_choose_role(p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid  uuid := auth.uid();
  v_meta jsonb;
  v_name text;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if p_role is null or p_role not in ('setter', 'player') then
    raise exception '막힘: 역할은 출제자 또는 응시자만 고를 수 있음';
  end if;
  if exists (select 1 from public.qz_profiles p where p.user_id = v_uid) then
    raise exception '막힘: 역할은 바꿀 수 없음';
  end if;

  -- 표시 이름: 깃허브 사용자 이름. 이메일과 그 일부는 쓰지 않음
  -- auth.users.raw_user_meta_data는 사용자가 updateUser({ data })로 바꿀 수 있으므로 쓰지 않고,
  -- 깃허브가 로그인할 때 채우는 auth.identities.identity_data를 읽음(리뷰 지적 1)
  select i.identity_data into v_meta from auth.identities i
  where i.user_id = v_uid and i.provider = 'github'
  limit 1;
  v_name := coalesce(
    nullif(btrim(v_meta ->> 'user_name'), ''),
    nullif(btrim(v_meta ->> 'preferred_username'), ''),
    '사용자-' || left(v_uid::text, 6)
  );

  insert into public.qz_profiles (user_id, display_name, role)
  values (v_uid, left(v_name, 50), p_role)
  on conflict (user_id) do nothing;
  if not found then
    raise exception '막힘: 역할은 바꿀 수 없음';
  end if;
end;
$function$;
revoke all on function public.qz_choose_role(text) from public, anon, authenticated, service_role;
grant execute on function public.qz_choose_role(text) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_approve_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid        uuid := auth.uid();
  v_q          public.qz_questions;
  v_contest    public.qz_contests;
  v_source     text;
  v_violations text[];
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if private.qz_my_role() is distinct from 'setter' then
    raise exception '막힘: 출제자만 승인할 수 있음';
  end if;

  select q.* into v_q from public.qz_questions q where q.id = p_question_id for update;
  if not found then
    raise exception '막힘: 승인할 수 없는 문항';
  end if;
  select c.* into v_contest from public.qz_contests c where c.id = v_q.contest_id;
  if v_contest.setter_id <> v_uid then
    raise exception '막힘: 승인할 수 없는 문항';
  end if;
  if now() >= v_contest.starts_at then
    raise exception '막힘: 시작한 대회의 문항은 승인할 수 없음';
  end if;
  if v_q.approved then
    raise exception '막힘: 이미 승인한 문항';
  end if;

  -- 자료 행을 잠그고 읽음: 자료 변경(T-3)과 동시에 승인해 근거 없는 승인 문항이 생기지 않게 함(리뷰 지적 4)
  select s.source_text into v_source from public.qz_contest_sources s
  where s.contest_id = v_q.contest_id
  for update;

  v_violations := private.qz_question_violations(v_q, v_source);
  if cardinality(v_violations) > 0 then
    raise exception '막힘: %', array_to_string(v_violations, ', ');
  end if;

  -- 트리거 T-4가 같은 규칙을 한 번 더 검사함
  update public.qz_questions q set approved = true, approved_at = now() where q.id = p_question_id;
end;
$function$;
revoke all on function public.qz_approve_question(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_approve_question(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_setter_questions(p_contest_id uuid)
 RETURNS TABLE(id uuid, body text, choices text[], correct_choice smallint, criterion text, evidence text, evidence_source text, origin text, approved boolean, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if private.qz_my_role() is distinct from 'setter' then
    raise exception '막힘: 출제자만 볼 수 있음';
  end if;
  if not exists (
    select 1 from public.qz_contests c where c.id = p_contest_id and c.setter_id = auth.uid()
  ) then
    raise exception '막힘: 자기 대회의 문항만 볼 수 있음';
  end if;

  return query
    select q.id, q.body, q.choices, q.correct_choice, q.criterion, q.evidence,
           q.evidence_source, q.origin, q.approved, q.created_at
    from public.qz_questions q
    where q.contest_id = p_contest_id
    order by q.created_at, q.id;
end;
$function$;
revoke all on function public.qz_setter_questions(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_setter_questions(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_start_attempt(p_contest_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_contest public.qz_contests;
  v_attempt uuid;
  v_count   integer;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if private.qz_my_role() is distinct from 'player' then
    raise exception '막힘: 응시자만 응시할 수 있음';
  end if;

  select c.* into v_contest from public.qz_contests c where c.id = p_contest_id;
  if not found then
    raise exception '막힘: 대회가 없음';
  end if;

  -- 이어 풀기: 이미 응시가 있으면 새로 만들지 않음
  select a.id into v_attempt from public.qz_attempts a
  where a.contest_id = p_contest_id and a.player_id = v_uid;
  if found then
    return v_attempt;
  end if;

  if now() < v_contest.starts_at then
    raise exception '막힘: 아직 시작하지 않은 대회';
  end if;
  if now() >= v_contest.ends_at then
    raise exception '막힘: 끝난 대회';
  end if;

  select count(*) into v_count from public.qz_questions q
  where q.contest_id = p_contest_id and q.approved;
  if v_count < 5 or v_count > 20 then
    raise exception '막힘: 승인한 문항이 5~20개인 대회만 응시할 수 있음';
  end if;

  -- 동시에 두 번 불러도 unique (contest_id, player_id)로 응시는 하나
  insert into public.qz_attempts (contest_id, player_id)
  values (p_contest_id, v_uid)
  on conflict (contest_id, player_id) do nothing
  returning id into v_attempt;
  if v_attempt is null then
    select a.id into v_attempt from public.qz_attempts a
    where a.contest_id = p_contest_id and a.player_id = v_uid;
    return v_attempt;
  end if;

  -- 그 순간 승인된 문항을 무작위 순서로, 문항마다 선택지 순서도 따로 섞어 저장 [R-32]
  insert into public.qz_attempt_questions (attempt_id, question_id, position, choice_order)
  select v_attempt, q.id, (row_number() over (order by random()))::smallint, o.ord
  from public.qz_questions q
  cross join lateral (
    -- q.id를 참조해야 문항마다 따로 섞임(참조가 없으면 한 번만 계산될 수 있음)
    select array_agg(x order by random())::smallint[] as ord
    from unnest('{1,2,3,4}'::smallint[]) as x
    where q.id is not null
  ) o
  where q.contest_id = p_contest_id and q.approved;

  return v_attempt;
end;
$function$;
revoke all on function public.qz_start_attempt(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_start_attempt(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_get_attempt(p_attempt_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_attempt public.qz_attempts;
  v_title   text;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;

  select a.* into v_attempt from public.qz_attempts a where a.id = p_attempt_id;
  if not found or v_attempt.player_id <> v_uid then
    raise exception '막힘: 자기 응시만 볼 수 있음';
  end if;
  select c.title into v_title from public.qz_contests c where c.id = v_attempt.contest_id;

  -- 제출했으면 문항 없이 제출 상태만
  if v_attempt.submitted_at is not null then
    return json_build_object(
      'attempt_id', v_attempt.id,
      'contest_id', v_attempt.contest_id,
      'title', v_title,
      'submitted', true,
      'is_late', v_attempt.is_late
    );
  end if;

  -- 제출 전이면 300초가 지나도 문항을 돌려줌(지각 제출 가능)
  return json_build_object(
    'attempt_id', v_attempt.id,
    'contest_id', v_attempt.contest_id,
    'title', v_title,
    'submitted', false,
    'started_at', v_attempt.started_at,
    'now', now(),
    'deadline', v_attempt.started_at + interval '300 seconds',
    'leave_count', v_attempt.leave_count,
    'questions', coalesce((
      select json_agg(
        json_build_object(
          'question_id', q.id,
          'position', aq.position,
          'body', q.body,
          'choices', (
            select json_agg(q.choices[t.orig] order by t.shown)
            from unnest(aq.choice_order) with ordinality as t(orig, shown)
          )
        )
        order by aq.position
      )
      from public.qz_attempt_questions aq
      join public.qz_questions q on q.id = aq.question_id
      where aq.attempt_id = v_attempt.id
    ), '[]'::json)
  );
end;
$function$;
revoke all on function public.qz_get_attempt(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_get_attempt(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_submit_attempt(p_attempt_id uuid, p_answers jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_attempt public.qz_attempts;
  v_item    jsonb;
  v_qid     uuid;
  v_shown   integer;
  v_order   smallint[];
  v_late    boolean;
  v_score   integer;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;

  select a.* into v_attempt from public.qz_attempts a where a.id = p_attempt_id for update;
  if not found or v_attempt.player_id <> v_uid then
    raise exception '막힘: 자기 응시만 제출할 수 있음';
  end if;
  if v_attempt.submitted_at is not null then
    raise exception '막힘: 이미 제출한 응시';
  end if;

  if p_answers is null then
    p_answers := '[]'::jsonb;
  end if;
  if jsonb_typeof(p_answers) <> 'array' then
    raise exception '막힘: 답안 형식이 맞지 않음';
  end if;

  for v_item in select e from jsonb_array_elements(p_answers) as e
  loop
    if jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item -> 'question_id') is distinct from 'string'
       or jsonb_typeof(v_item -> 'shown') is distinct from 'number'
       or (v_item ->> 'shown') not in ('1', '2', '3', '4') then
      raise exception '막힘: 답안 형식이 맞지 않음(선택지 자리는 1~4)';
    end if;
    -- uuid 모양이 아니면 형 변환 오류(22P02) 대신 「막힘」으로 끝냄(리뷰 지적 5)
    if (v_item ->> 'question_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception '막힘: 답안 형식이 맞지 않음(문항 id)';
    end if;
    v_qid := (v_item ->> 'question_id')::uuid;
    v_shown := (v_item ->> 'shown')::integer;

    select aq.choice_order into v_order from public.qz_attempt_questions aq
    where aq.attempt_id = p_attempt_id and aq.question_id = v_qid;
    if not found then
      raise exception '막힘: 이 응시에 없는 문항';
    end if;

    insert into public.qz_responses (attempt_id, question_id, choice)
    values (p_attempt_id, v_qid, v_order[v_shown])
    on conflict (attempt_id, question_id) do nothing;
    if not found then
      raise exception '막힘: 같은 문항에 답이 두 번 있음';
    end if;
  end loop;

  -- 지각: 서버 시각 기준 300초 초과(밀리초까지 비교) [D-01, D-24]
  v_late := (now() - v_attempt.started_at) > interval '300 seconds';
  if v_late then
    v_score := 0;
  else
    select count(*) into v_score
    from public.qz_responses r
    join public.qz_questions q on q.id = r.question_id
    where r.attempt_id = p_attempt_id and r.choice = q.correct_choice;
  end if;

  update public.qz_attempts a
  set submitted_at = now(), is_late = v_late, score = v_score
  where a.id = p_attempt_id;

  return json_build_object('is_late', v_late, 'score', v_score);
end;
$function$;
revoke all on function public.qz_submit_attempt(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.qz_submit_attempt(uuid, jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_record_leave(p_attempt_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_attempt public.qz_attempts;
  v_count   integer;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;

  select a.* into v_attempt from public.qz_attempts a where a.id = p_attempt_id for update;
  if not found or v_attempt.player_id <> v_uid then
    raise exception '막힘: 자기 응시만 기록할 수 있음';
  end if;
  if v_attempt.submitted_at is not null then
    raise exception '막힘: 제출한 응시';
  end if;

  update public.qz_attempts a set leave_count = a.leave_count + 1
  where a.id = p_attempt_id
  returning a.leave_count into v_count;
  return v_count;
end;
$function$;
revoke all on function public.qz_record_leave(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_record_leave(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_leaderboard(p_contest_id uuid)
 RETURNS TABLE(rank bigint, name text, score integer, elapsed bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    rank() over (order by t.score desc, t.elapsed asc) as rank,
    t.display_name as name,
    t.score,
    t.elapsed
  from (
    select p.display_name, a.score,
           floor(extract(epoch from (a.submitted_at - a.started_at)))::bigint as elapsed
    from public.qz_attempts a
    join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest_id
      and a.submitted_at is not null
      and a.is_late = false
  ) t
  order by 1, t.elapsed, t.display_name;
$function$;
revoke all on function public.qz_leaderboard(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_leaderboard(uuid) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.qz_my_answers(p_contest_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid      uuid := auth.uid();
  v_attempt  public.qz_attempts;
  v_ends_at  timestamptz;
  v_revealed boolean;
  v_rows     json;
begin
  if v_uid is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if private.qz_my_role() is distinct from 'player' then
    raise exception '막힘: 응시자만 볼 수 있음';
  end if;

  select a.* into v_attempt from public.qz_attempts a
  where a.contest_id = p_contest_id and a.player_id = v_uid;
  if not found then
    raise exception '막힘: 응시 기록이 없음';
  end if;
  if v_attempt.submitted_at is null then
    raise exception '막힘: 제출한 뒤에 볼 수 있음';
  end if;

  select c.ends_at into v_ends_at from public.qz_contests c where c.id = p_contest_id;
  v_revealed := now() >= v_ends_at + interval '5 minutes';

  select json_agg(
    case when v_revealed then
      json_build_object(
        'position', aq.position,
        'body', q.body,
        'my_choice', case when r.choice is null then null else q.choices[r.choice] end,
        'correct_choice', q.choices[q.correct_choice],
        'is_correct', coalesce(r.choice = q.correct_choice, false)
      )
    else
      -- 공개 전에는 정답·맞음 여부 키 자체를 넣지 않음
      json_build_object(
        'position', aq.position,
        'body', q.body,
        'my_choice', case when r.choice is null then null else q.choices[r.choice] end
      )
    end
    order by aq.position
  ) into v_rows
  from public.qz_attempt_questions aq
  join public.qz_questions q on q.id = aq.question_id
  left join public.qz_responses r on r.attempt_id = aq.attempt_id and r.question_id = aq.question_id
  where aq.attempt_id = v_attempt.id;

  return json_build_object(
    'score', v_attempt.score,
    'is_late', v_attempt.is_late,
    'revealed', v_revealed,
    'rows', coalesce(v_rows, '[]'::json)
  );
end;
$function$;
revoke all on function public.qz_my_answers(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_my_answers(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_list_attempts(p_contest_id uuid)
 RETURNS TABLE(display_name text, started_at timestamp with time zone, submitted boolean, is_late boolean, score integer, leave_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인 필요';
  end if;
  if private.qz_my_role() is distinct from 'setter' then
    raise exception '막힘: 출제자만 볼 수 있음';
  end if;
  if not exists (
    select 1 from public.qz_contests c where c.id = p_contest_id and c.setter_id = auth.uid()
  ) then
    raise exception '막힘: 자기 대회의 응시 목록만 볼 수 있음';
  end if;

  return query
    select p.display_name, a.started_at, a.submitted_at is not null, a.is_late, a.score, a.leave_count
    from public.qz_attempts a
    join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest_id
    order by a.started_at, p.display_name;
end;
$function$;
revoke all on function public.qz_list_attempts(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qz_list_attempts(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.qz_hook_before_user_created(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_provider  text := event -> 'user' -> 'app_metadata' ->> 'provider';
  v_anonymous text := event -> 'user' ->> 'is_anonymous';
begin
  if v_provider = 'email' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', '막힘: 이메일 가입은 막혀 있습니다'
      )
    );
  end if;

  if v_anonymous = 'true' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', '막힘: 익명 가입은 막혀 있습니다'
      )
    );
  end if;

  -- 그 밖은 통과
  return '{}'::jsonb;
end;
$function$;
revoke all on function public.qz_hook_before_user_created(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.qz_hook_before_user_created(jsonb) to supabase_auth_admin;

-- Auth 훅 함수를 부르는 역할이 public 스키마를 쓸 수 있게 함
grant usage on schema public to supabase_auth_admin;

-- 6. 트리거
CREATE TRIGGER qz_profiles_lock BEFORE UPDATE ON public.qz_profiles FOR EACH ROW EXECUTE FUNCTION private.qz_profiles_lock();
CREATE TRIGGER qz_contests_guard BEFORE INSERT OR UPDATE ON public.qz_contests FOR EACH ROW EXECUTE FUNCTION private.qz_contests_guard();
CREATE TRIGGER qz_sources_guard BEFORE INSERT OR UPDATE ON public.qz_contest_sources FOR EACH ROW EXECUTE FUNCTION private.qz_sources_guard();
CREATE TRIGGER qz_questions_guard BEFORE INSERT OR DELETE OR UPDATE ON public.qz_questions FOR EACH ROW EXECUTE FUNCTION private.qz_questions_guard();
CREATE TRIGGER qz_attempts_guard BEFORE UPDATE ON public.qz_attempts FOR EACH ROW EXECUTE FUNCTION private.qz_attempts_guard();
CREATE TRIGGER qz_attempt_questions_lock BEFORE DELETE OR UPDATE ON public.qz_attempt_questions FOR EACH ROW EXECUTE FUNCTION private.qz_attempt_questions_lock();
CREATE TRIGGER qz_responses_lock BEFORE DELETE OR UPDATE ON public.qz_responses FOR EACH ROW EXECUTE FUNCTION private.qz_responses_lock();

-- 7. RLS 켜기(7개 테이블 모두)
alter table public.qz_profiles enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_attempt_questions enable row level security;
alter table public.qz_responses enable row level security;

-- 8. 정책 12개(qz_attempt_questions, qz_responses에는 정책 없음: 직접 읽기·쓰기 불가)
create policy qz_attempts_select_own on public.qz_attempts as permissive for select to authenticated using ((player_id = ( SELECT auth.uid() AS uid)));
create policy qz_sources_insert_own_before_start on public.qz_contest_sources as permissive for insert to authenticated with check (((setter_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid)) AND (c.starts_at > now()))))));
create policy qz_sources_select_own on public.qz_contest_sources as permissive for select to authenticated using ((setter_id = ( SELECT auth.uid() AS uid)));
create policy qz_sources_update_own on public.qz_contest_sources as permissive for update to authenticated using ((setter_id = ( SELECT auth.uid() AS uid))) with check ((setter_id = ( SELECT auth.uid() AS uid)));
create policy qz_contests_insert_setter on public.qz_contests as permissive for insert to authenticated with check (((setter_id = ( SELECT auth.uid() AS uid)) AND (private.qz_my_role() = 'setter'::text)));
create policy qz_contests_select_all on public.qz_contests as permissive for select to anon, authenticated using (true);
create policy qz_contests_update_own_before_start on public.qz_contests as permissive for update to authenticated using (((setter_id = ( SELECT auth.uid() AS uid)) AND (starts_at > now()))) with check ((setter_id = ( SELECT auth.uid() AS uid)));
create policy qz_profiles_select_own on public.qz_profiles as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy qz_questions_delete_own_draft_before_start on public.qz_questions as permissive for delete to authenticated using (((setter_id = ( SELECT auth.uid() AS uid)) AND (approved = false) AND (EXISTS ( SELECT 1
   FROM public.qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.starts_at > now()))))));
create policy qz_questions_insert_own_before_start on public.qz_questions as permissive for insert to authenticated with check (((setter_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid)) AND (c.starts_at > now()))))));
create policy qz_questions_select_own on public.qz_questions as permissive for select to authenticated using ((setter_id = ( SELECT auth.uid() AS uid)));
create policy qz_questions_update_own_draft on public.qz_questions as permissive for update to authenticated using (((setter_id = ( SELECT auth.uid() AS uid)) AND (approved = false))) with check ((setter_id = ( SELECT auth.uid() AS uid)));

-- 9. 테이블·열 권한(Supabase 기본 권한을 모두 거두고 필요한 것만 줌)
revoke all on table public.qz_profiles from anon, authenticated;
revoke all on table public.qz_contests from anon, authenticated;
revoke all on table public.qz_contest_sources from anon, authenticated;
revoke all on table public.qz_questions from anon, authenticated;
revoke all on table public.qz_attempts from anon, authenticated;
revoke all on table public.qz_attempt_questions from anon, authenticated;
revoke all on table public.qz_responses from anon, authenticated;
grant select on public.qz_profiles to authenticated;
grant select on public.qz_contests to anon, authenticated;
grant insert (ends_at, starts_at, title) on public.qz_contests to authenticated;
grant update (ends_at, starts_at, title) on public.qz_contests to authenticated;
grant select on public.qz_contest_sources to authenticated;
grant insert (contest_id, source_text) on public.qz_contest_sources to authenticated;
grant update (source_text) on public.qz_contest_sources to authenticated;
-- 정답 열 correct_choice는 select 권한에서 뺌(정답은 권한을 검사하는 RPC로만 돌려줌)
grant select (approved, approved_at, body, choices, contest_id, created_at, criterion, evidence, evidence_source, id, origin, setter_id) on public.qz_questions to authenticated;
grant insert (body, choices, contest_id, correct_choice, criterion, evidence, evidence_source, origin) on public.qz_questions to authenticated;
grant update (body, choices, correct_choice, criterion, evidence, evidence_source) on public.qz_questions to authenticated;
grant delete on public.qz_questions to authenticated;
grant select on public.qz_attempts to authenticated;
-- qz_attempt_questions, qz_responses: anon·authenticated에 아무 권한도 주지 않음(RPC로만 다룸)
