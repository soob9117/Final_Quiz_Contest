-- P4-1: qz_ 테이블 7개, 제약, 인덱스 (DESIGN 3장)
-- 권한(grant·RLS)은 20261211180200_qz_grants_rls.sql에서 정함.

-- 사용자 프로필과 역할
create table public.qz_profiles (
  user_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50 and btrim(display_name) <> ''),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()
);

-- 대회
create table public.qz_contests (
  id         uuid primary key default gen_random_uuid(),
  setter_id  uuid not null default auth.uid() references public.qz_profiles (user_id),
  title      text not null check (char_length(title) between 1 and 100 and btrim(title) <> ''),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_at timestamptz not null default now(),
  -- 대회 기간 360초 이상 86400초 이하 [D-02]
  constraint qz_contests_duration check (ends_at - starts_at between interval '360 seconds' and interval '86400 seconds')
);

-- 대회의 자료(출제자만 읽음, DESIGN 4.3절)
create table public.qz_contest_sources (
  contest_id  uuid primary key references public.qz_contests (id),
  setter_id   uuid not null default auth.uid() references public.qz_profiles (user_id),
  source_text text not null check (char_length(source_text) <= 20000),
  updated_at  timestamptz not null default now()
);

-- 문항
create table public.qz_questions (
  id              uuid primary key default gen_random_uuid(),
  contest_id      uuid not null references public.qz_contests (id),
  setter_id       uuid not null default auth.uid() references public.qz_profiles (user_id),
  body            text not null check (char_length(body) between 1 and 1000 and body ~ '\S'),
  choices         text[] not null,
  correct_choice  smallint not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  criterion       text not null default '' check (char_length(criterion) <= 500),
  evidence        text not null default '' check (char_length(evidence) <= 1000),
  evidence_source text not null default '' check (char_length(evidence_source) <= 500),
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now(),
  approved_at     timestamptz,
  -- 선택지: 1차원, 1번부터 4개, null 없음, 각 1~300자
  -- cardinality를 맨 앞에 둠: 빈 배열이면 다른 식이 모두 null이 되어 check가 통과해 버리기 때문(리뷰 지적 2)
  constraint qz_questions_choices check (
    cardinality(choices) = 4
    and array_ndims(choices) = 1
    and array_lower(choices, 1) = 1
    and array_length(choices, 1) = 4
    and array_position(choices, null) is null
    and char_length(choices[1]) between 1 and 300
    and char_length(choices[2]) between 1 and 300
    and char_length(choices[3]) between 1 and 300
    and char_length(choices[4]) between 1 and 300
  )
);

-- 응시
create table public.qz_attempts (
  id           uuid primary key default gen_random_uuid(),
  contest_id   uuid not null references public.qz_contests (id),
  player_id    uuid not null default auth.uid() references public.qz_profiles (user_id),
  started_at   timestamptz not null default now(),
  submitted_at timestamptz,
  score        integer check (score >= 0),
  is_late      boolean,
  leave_count  integer not null default 0 check (leave_count >= 0),
  -- 한 대회에 한 번만 응시 [R-19, R-20]
  constraint qz_attempts_once unique (contest_id, player_id),
  constraint qz_attempts_submit_after_start check (submitted_at is null or submitted_at >= started_at),
  -- 제출 전에는 셋 다 비고, 제출 뒤에는 셋 다 있음
  constraint qz_attempts_submit_fields check (
    (submitted_at is null) = (score is null) and (submitted_at is null) = (is_late is null)
  )
);

-- 응시마다 섞은 문항 순서와 선택지 순서 [R-32]
create table public.qz_attempt_questions (
  attempt_id   uuid not null references public.qz_attempts (id),
  question_id  uuid not null references public.qz_questions (id),
  position     smallint not null check (position between 1 and 20),
  -- choice_order[k] = 화면 k번째 자리에 보이는 선택지의 원래 번호. {1,2,3,4}의 순열
  choice_order smallint[] not null check (
    array_ndims(choice_order) = 1
    and array_lower(choice_order, 1) = 1
    and array_length(choice_order, 1) = 4
    and choice_order @> '{1,2,3,4}'::smallint[]
    and choice_order <@ '{1,2,3,4}'::smallint[]
  ),
  primary key (attempt_id, question_id),
  constraint qz_attempt_questions_position unique (attempt_id, position)
);

-- 답안(고른 선택지의 섞기 전 번호)
create table public.qz_responses (
  attempt_id  uuid not null,
  question_id uuid not null,
  choice      smallint not null check (choice between 1 and 4),
  primary key (attempt_id, question_id),
  -- 그 응시에 나온 문항에만 답할 수 있음
  foreign key (attempt_id, question_id) references public.qz_attempt_questions (attempt_id, question_id)
);

-- 외래 키 조회용 인덱스
create index qz_contests_setter_id_idx on public.qz_contests (setter_id);
create index qz_contest_sources_setter_id_idx on public.qz_contest_sources (setter_id);
create index qz_questions_contest_id_idx on public.qz_questions (contest_id);
create index qz_questions_setter_id_idx on public.qz_questions (setter_id);
create index qz_attempts_player_id_idx on public.qz_attempts (player_id);
create index qz_attempt_questions_question_id_idx on public.qz_attempt_questions (question_id);
