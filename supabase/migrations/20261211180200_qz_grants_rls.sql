-- P4-2: 테이블·열 권한(grant)과 RLS 정책 (DESIGN 4.1~4.4절)
-- Supabase는 새 테이블에 anon·authenticated의 모든 권한을 기본으로 주므로 먼저 모두 회수함.
-- 원칙(CLAUDE.md 7번): qz_questions에 응시자용 select 정책이나 correct_choice 열의 select grant를 두지 않음.

revoke all on table public.qz_profiles          from anon, authenticated;
revoke all on table public.qz_contests          from anon, authenticated;
revoke all on table public.qz_contest_sources   from anon, authenticated;
revoke all on table public.qz_questions         from anon, authenticated;
revoke all on table public.qz_attempts          from anon, authenticated;
revoke all on table public.qz_attempt_questions from anon, authenticated;
revoke all on table public.qz_responses         from anon, authenticated;

-- 7개 테이블 모두 RLS 켜기
alter table public.qz_profiles          enable row level security;
alter table public.qz_contests          enable row level security;
alter table public.qz_contest_sources   enable row level security;
alter table public.qz_questions         enable row level security;
alter table public.qz_attempts          enable row level security;
alter table public.qz_attempt_questions enable row level security;
alter table public.qz_responses         enable row level security;

-- ── 테이블·열 권한(DESIGN 4.2절) ──
-- 주인 열(user_id, setter_id, player_id)과 서버가 정할 열(approved, started_at, submitted_at,
-- score, is_late, leave_count)은 insert·update 권한에서 뺌

grant select on public.qz_profiles to authenticated;

grant select on public.qz_contests to anon, authenticated;
grant insert (title, starts_at, ends_at) on public.qz_contests to authenticated;
grant update (title, starts_at, ends_at) on public.qz_contests to authenticated;

grant select on public.qz_contest_sources to authenticated;
grant insert (contest_id, source_text) on public.qz_contest_sources to authenticated;
grant update (source_text) on public.qz_contest_sources to authenticated;

-- correct_choice는 select 열 목록에 넣지 않음(두 겹 보호의 첫째, D-21)
grant select (id, contest_id, setter_id, body, choices, approved, criterion, evidence,
              evidence_source, origin, created_at, approved_at)
  on public.qz_questions to authenticated;
grant insert (contest_id, body, choices, correct_choice, criterion, evidence, evidence_source, origin)
  on public.qz_questions to authenticated;
grant update (body, choices, correct_choice, criterion, evidence, evidence_source)
  on public.qz_questions to authenticated;
grant delete on public.qz_questions to authenticated;

grant select on public.qz_attempts to authenticated;

-- qz_attempt_questions, qz_responses: 권한 없음(RPC로만)

-- ── RLS 정책(DESIGN 4.4절) ──

-- qz_profiles: 자기 행만 읽음
create policy qz_profiles_select_own on public.qz_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

-- qz_contests: 누구나 읽음, 출제자만 개최, 시작 전 자기 대회만 수정
create policy qz_contests_select_all on public.qz_contests
  for select to anon, authenticated
  using (true);

create policy qz_contests_insert_setter on public.qz_contests
  for insert to authenticated
  with check (setter_id = (select auth.uid()) and private.qz_my_role() = 'setter');

create policy qz_contests_update_own_before_start on public.qz_contests
  for update to authenticated
  using (setter_id = (select auth.uid()) and starts_at > now())
  with check (setter_id = (select auth.uid()));

-- qz_contest_sources: 자기 자료만
create policy qz_sources_select_own on public.qz_contest_sources
  for select to authenticated
  using (setter_id = (select auth.uid()));

create policy qz_sources_insert_own_before_start on public.qz_contest_sources
  for insert to authenticated
  with check (
    setter_id = (select auth.uid())
    and exists (
      select 1 from public.qz_contests c
      where c.id = contest_id and c.setter_id = (select auth.uid()) and c.starts_at > now()
    )
  );

create policy qz_sources_update_own on public.qz_contest_sources
  for update to authenticated
  using (setter_id = (select auth.uid()))
  with check (setter_id = (select auth.uid()));

-- qz_questions: 자기 대회의 문항만(응시자용 select 정책은 두지 않음)
create policy qz_questions_select_own on public.qz_questions
  for select to authenticated
  using (setter_id = (select auth.uid()));

create policy qz_questions_insert_own_before_start on public.qz_questions
  for insert to authenticated
  with check (
    setter_id = (select auth.uid())
    and exists (
      select 1 from public.qz_contests c
      where c.id = contest_id and c.setter_id = (select auth.uid()) and c.starts_at > now()
    )
  );

create policy qz_questions_update_own_draft on public.qz_questions
  for update to authenticated
  using (setter_id = (select auth.uid()) and approved = false)
  with check (setter_id = (select auth.uid()));

create policy qz_questions_delete_own_draft_before_start on public.qz_questions
  for delete to authenticated
  using (
    setter_id = (select auth.uid())
    and approved = false
    and exists (
      select 1 from public.qz_contests c
      where c.id = contest_id and c.starts_at > now()
    )
  );

-- qz_attempts: 자기 응시만 읽음(쓰기는 RPC로만)
create policy qz_attempts_select_own on public.qz_attempts
  for select to authenticated
  using (player_id = (select auth.uid()));

-- qz_attempt_questions, qz_responses: 정책 없음(RLS가 켜져 있어 모두 거부)
