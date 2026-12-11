-- P4-3: private 스키마, 정책·트리거용 함수, 트리거 T-1~T-7 (DESIGN 4.1, 4.5, 5장)
-- private 스키마는 REST(PostgREST)로 노출되지 않음.
-- 정책(20261211180200)이 private.qz_my_role()을 쓰므로 이 파일을 grant·RLS 파일보다 먼저 적용함.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 지금 로그인한 사용자의 역할('setter' / 'player' / 프로필 없으면 null). 정책에서 씀
create function private.qz_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.qz_profiles p where p.user_id = auth.uid();
$$;

-- 근거 비교용 정규화: 앞뒤 공백 제거 + 연속 공백(줄바꿈 포함)을 공백 하나로 [D-08]
create function private.qz_norm(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
$$;

-- 승인 규칙 검사(DESIGN 5.1절). 어긴 규칙의 설명 배열을 돌려줌(비면 통과)
create function private.qz_question_violations(q public.qz_questions, p_source text)
returns text[]
language plpgsql
stable
set search_path = ''
as $$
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
$$;

-- T-1: 역할과 사용자 id는 바꿀 수 없음 [R-04, R-50, R-52, D-15]
create function private.qz_profiles_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id or new.role <> old.role then
    raise exception '막힘: 역할은 바꿀 수 없음';
  end if;
  return new;
end;
$$;

create trigger qz_profiles_lock
before update on public.qz_profiles
for each row execute function private.qz_profiles_lock();

-- T-2: 대회 시작 시각과 시작 뒤 잠금 [R-13, R-14, R-17, D-03]
create function private.qz_contests_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create trigger qz_contests_guard
before insert or update on public.qz_contests
for each row execute function private.qz_contests_guard();

-- T-3: 자료는 시작 전에만, 승인 문항의 근거를 지우는 변경은 막음 [R-17, R-60, D-08, D-23]
create function private.qz_sources_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create trigger qz_sources_guard
before insert or update on public.qz_contest_sources
for each row execute function private.qz_sources_guard();

-- T-4: 문항은 시작 전에만, 승인한 문항은 바꾸거나 지울 수 없음 [R-10, R-11, R-17, R-18, D-06~D-10]
create function private.qz_questions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create trigger qz_questions_guard
before insert or update or delete on public.qz_questions
for each row execute function private.qz_questions_guard();

-- T-5: 응시의 주인·시작 시각은 바꿀 수 없고, 제출 뒤에는 결과를 바꿀 수 없음 [R-21, R-50~R-52, D-18]
create function private.qz_attempts_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create trigger qz_attempts_guard
before update on public.qz_attempts
for each row execute function private.qz_attempts_guard();

-- T-6: 답안은 제출 때 한 번 넣고 바꾸거나 지울 수 없음 [R-21, R-51]
create function private.qz_responses_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '막힘: 제출한 답안은 바꿀 수 없음';
end;
$$;

create trigger qz_responses_lock
before update or delete on public.qz_responses
for each row execute function private.qz_responses_lock();

-- T-7: 응시마다 섞은 순서는 바뀌지 않음 [R-22, R-32]
create function private.qz_attempt_questions_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '막힘: 섞은 순서는 바꿀 수 없음';
end;
$$;

create trigger qz_attempt_questions_lock
before update or delete on public.qz_attempt_questions
for each row execute function private.qz_attempt_questions_lock();

-- 함수 실행 권한(DESIGN 4.5절): 기본으로 PUBLIC에 있는 실행 권한을 모두 회수하고,
-- 정책에서 쓰는 qz_my_role만 authenticated에 줌
revoke execute on function private.qz_my_role() from public, anon, authenticated;
revoke execute on function private.qz_norm(text) from public, anon, authenticated;
revoke execute on function private.qz_question_violations(public.qz_questions, text) from public, anon, authenticated;
revoke execute on function private.qz_profiles_lock() from public, anon, authenticated;
revoke execute on function private.qz_contests_guard() from public, anon, authenticated;
revoke execute on function private.qz_sources_guard() from public, anon, authenticated;
revoke execute on function private.qz_questions_guard() from public, anon, authenticated;
revoke execute on function private.qz_attempts_guard() from public, anon, authenticated;
revoke execute on function private.qz_responses_lock() from public, anon, authenticated;
revoke execute on function private.qz_attempt_questions_lock() from public, anon, authenticated;

grant execute on function private.qz_my_role() to authenticated;
