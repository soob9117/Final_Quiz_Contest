-- P4-4: RPC 10개 (DESIGN 6장)
-- 공통: security definer + set search_path = ''. RLS를 건너뛰므로 함수마다 맨 앞에서
-- 로그인, 역할, 대상 행의 주인을 검사함. 규칙 위반은 '막힘: <이유>'(SQLSTATE P0001)로 끝냄.
-- 동적 SQL(execute)은 쓰지 않음.

-- 첫 로그인 뒤 역할 고르기 [R-04~R-06, D-15, D-16]
create function public.qz_choose_role(p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 초안 승인 [R-10, R-11, R-18, R-58~R-62, R-75, D-05, D-07~D-10]
create function public.qz_approve_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 출제자의 문항 목록(정답 포함). 출제자에게 정답을 돌려주는 유일한 길 [R-39, D-21]
create function public.qz_setter_questions(p_contest_id uuid)
returns table (
  id uuid, body text, choices text[], correct_choice smallint, criterion text, evidence text,
  evidence_source text, origin text, approved boolean, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

-- 응시 시작(이미 있으면 그 응시를 돌려줌) [R-07, R-15, R-16, R-19, R-20, R-22, R-28, R-32, D-05]
create function public.qz_start_attempt(p_contest_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 응시 화면용 정보. correct_choice는 넣지 않음 [R-22, R-26, R-32, R-37, R-39, R-77, R-78, D-12]
create function public.qz_get_attempt(p_attempt_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

-- 제출: 화면 자리 번호를 원래 번호로 바꿔 저장하고 서버 시각으로 지각·점수를 정함
-- [R-21, R-23~R-29, R-51, R-52, D-01, D-04]
create function public.qz_submit_attempt(p_attempt_id uuid, p_answers jsonb)
returns json
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 화면 이탈 1회 기록(미제출일 때만, 줄이는 길 없음) [R-33~R-35, D-17, D-18]
create function public.qz_record_leave(p_attempt_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- 순위표: 제시간 제출만, 이름·점수·풀이 시간만 [R-30, R-31, R-44~R-49, D-13]
create function public.qz_leaderboard(p_contest_id uuid)
returns table (rank bigint, name text, score integer, elapsed bigint)
language sql
stable
security definer
set search_path = ''
as $$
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
$$;

-- 내 답안: 자기 응시만, 정답은 공개 시각(종료 + 5분) 뒤에만 [R-38~R-43, R-80, D-12]
create function public.qz_my_answers(p_contest_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

-- 출제자의 응시 목록(이메일 없음) [R-36, R-71, D-14]
create function public.qz_list_attempts(p_contest_id uuid)
returns table (
  display_name text, started_at timestamptz, submitted boolean, is_late boolean,
  score integer, leave_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

-- 함수 실행 권한(DESIGN 4.5절): 기본으로 있는 실행 권한을 모두 회수하고 필요한 역할에만 줌
revoke execute on function public.qz_choose_role(text)              from public, anon, authenticated;
revoke execute on function public.qz_approve_question(uuid)         from public, anon, authenticated;
revoke execute on function public.qz_setter_questions(uuid)         from public, anon, authenticated;
revoke execute on function public.qz_start_attempt(uuid)            from public, anon, authenticated;
revoke execute on function public.qz_get_attempt(uuid)              from public, anon, authenticated;
revoke execute on function public.qz_submit_attempt(uuid, jsonb)    from public, anon, authenticated;
revoke execute on function public.qz_record_leave(uuid)             from public, anon, authenticated;
revoke execute on function public.qz_leaderboard(uuid)              from public, anon, authenticated;
revoke execute on function public.qz_my_answers(uuid)               from public, anon, authenticated;
revoke execute on function public.qz_list_attempts(uuid)            from public, anon, authenticated;

grant execute on function public.qz_leaderboard(uuid)            to anon, authenticated;
grant execute on function public.qz_choose_role(text)            to authenticated;
grant execute on function public.qz_approve_question(uuid)       to authenticated;
grant execute on function public.qz_setter_questions(uuid)       to authenticated;
grant execute on function public.qz_start_attempt(uuid)          to authenticated;
grant execute on function public.qz_get_attempt(uuid)            to authenticated;
grant execute on function public.qz_submit_attempt(uuid, jsonb)  to authenticated;
grant execute on function public.qz_record_leave(uuid)           to authenticated;
grant execute on function public.qz_my_answers(uuid)             to authenticated;
grant execute on function public.qz_list_attempts(uuid)          to authenticated;
