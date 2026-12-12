-- P6-4: 이메일 가입과 익명 가입 막기(A-15, D-29, R-93)
-- Supabase Auth의 Before User Created 훅으로 쓰는 함수
-- - 새 사용자가 만들어지기 직전에 Supabase Auth가 이 함수를 부름(기존 사용자의 로그인에는 부르지 않음)
-- - 거절: app_metadata.provider가 'email'이거나, is_anonymous가 true일 때만
-- - 그 밖(github 등)은 모두 통과. 깃허브 새 사용자의 첫 로그인은 그대로 됨
-- - 함수를 만든 뒤 대시보드 Authentication → Auth Hooks에서 사용자가 직접 등록해야 동작함
-- 형식 근거: Supabase 문서 「Before User Created Hook」(입력 event.user, 거절은 error.http_code·message)

create function public.qz_hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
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
$$;

-- 실행 권한: Supabase Auth(supabase_auth_admin)만. 브라우저(anon, authenticated)에서는 부를 수 없게 함
revoke execute on function public.qz_hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.qz_hook_before_user_created(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
