/* P9 공격 시험 묶음 (TEST-PLAN 4장, DESIGN 9장 A-01~A-101)
 *
 * 쓰는 법
 * 1. 배포 앱(https://quiz-contest-soob9117.vercel.app)을 그 역할의 창으로 엶
 *    - 외부인: 로그인하지 않은 시크릿 창
 *    - 응시자1·2·3, 출제자1·2: 그 계정으로 로그인한 창(비밀번호는 학생이 직접 넣음)
 * 2. 아래 CONFIG의 SB_KEY 자리에 publishable 키를 붙이고, 대회 id 등을 채움
 *    (키는 이 파일에 저장하지 않음. 콘솔에 붙일 때만 넣음)
 * 3. 이 파일 전체를 F12 → Console에 붙여 넣고 Enter
 * 4. await P9.ids()            → 이 창의 uid와 자기 응시·대회·문항 id를 찍음(CONFIG 채우기용)
 *    await P9.run('anon')      → 외부인 공격을 위험도 높은 순서로 실행하고 표를 찍음
 *    역할 이름: anon, player1, player2, player3, setter1, setter2
 *    await P9.run('setter1', ['A-58', 'A-59'])  → 고른 번호만 실행
 * 4-1. 픽스처: 출제자 창의 「[시험] P9-…」 대회 화면에서 await P9.seed(승인 수, 초안 수)
 *      (자료 → 문항 → 승인. 화면과 같은 권한 경로, K3 시간용의 광합성 자료·문항)
 * 5. 판정 칸이 「확인 필요」인 것(Z: 아무것도 안 바뀐 듯한 응답)은 출제자1 창의
 *    await P9.snapshot() (공격 전) → await P9.compare() (공격 뒤) 로 값이 그대로인지 확인함
 *
 * 기호(TEST-PLAN 1.5절): G 권한 없음, W RLS with check, E 빈 결과, Z 0행 변경, B 함수·트리거 「막힘」,
 *                        C 제약 위반, N 없는 함수·스키마, F 걸러진 결과, OK 성공이 기대
 * 비밀번호·secret 키는 어디에도 넣지 않음. 세션은 이 창의 로그인 쿠키에서 읽음
 */
(() => {
  const CONFIG = {
    SB_URL: 'https://ifcklugwuyulhxqrhjnk.supabase.co',
    SB_KEY: '<여기에 publishable 키>',
    // 시험용 대회(TEST-PLAN 1.3절). 대회 화면 주소 /contests/<id> 에서 얻음
    K1: '<P9-K1: 출제자1, 시작 전, 자료 있음, 승인 5개 + 초안 1개 이상>',
    K2: '<P9-K2: 출제자1, 진행 중(2시간 이상), 승인 5개 + 시작 전에 남긴 초안 1개, 응시자1 제출, 응시자2 미제출, 응시자3 미응시>',
    K3: '<P9-K3: 출제자2, 시작 전, 초안 1개 + 승인 1개>',
    K4: '<P9-K4: 출제자1, 진행 중, 승인 4개>',
    // 끝난 대회: 응시자1이 응시한 적 없는 대회여야 함(응시가 있으면 이어 풀기로 옛 id가 와서 A-35가 잘못 「실패」가 됨, 12/13)
    ENDED: '4deca282-5b17-45df-8550-f133ec38eabc', // [시험] K3 시간용(끝남, 승인 5개, 응시자1 응시 없음)
    // 다른 창에서 P9.ids()로 얻어 채움
    K1_DRAFT: '<출제자1 창 P9.ids()의 K1 초안 id>',
    SETTER1_UID: '<출제자1 창 P9.ids()의 uid>',
    P2_K2_ATTEMPT: '<응시자2 창 P9.ids()의 K2 응시 id>',
  };

  // ── 공통 ────────────────────────────────────────────────
  function token() {
    const ref = new URL(CONFIG.SB_URL).hostname.split('.')[0];
    const name = `sb-${ref}-auth-token`;
    const parts = document.cookie.split('; ')
      .filter((c) => c.startsWith(name))
      .sort()
      .map((c) => c.slice(c.indexOf('=') + 1));
    if (!parts.length) return null;
    let v = decodeURIComponent(parts.join(''));
    if (v.startsWith('base64-')) v = atob(v.slice(7).replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(v).access_token;
  }
  const me = () => {
    const t = token();
    return t ? JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub : null;
  };

  const EXPIRED_HELP = '출입증(JWT)이 만료됨(401 PGRST303). 이 결과는 쓰지 말고, 같은 창에서 새 탭으로 배포 앱 첫 화면을 한 번 열어 쿠키를 갱신한 뒤 이 탭에서 같은 명령을 다시 실행하세요.';
  let expiredWarned = false;

  async function call(path, opt = {}) {
    const t = token();
    const r = await fetch(CONFIG.SB_URL + path, {
      ...opt,
      headers: {
        apikey: CONFIG.SB_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal', // qz_questions 쓰기 시험이 열 권한 때문에 엉뚱하게 G로 끝나지 않게(TEST-PLAN 1.2절)
        ...(t ? { Authorization: 'Bearer ' + t } : {}),
        ...(opt.headers || {}),
      },
    });
    const text = await r.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* 글 응답 */ }
    // 출입증(JWT) 만료: 쿠키의 토큰은 매번 다시 읽지만, 쿠키 자체는 앱 화면을 새로 열어야(서버가) 갱신함(12/13 P6)
    if (r.status === 401 && /PGRST303|JWT expired/.test(text) && !expiredWarned) {
      expiredWarned = true;
      console.warn(EXPIRED_HELP);
    }
    return { status: r.status, text, json };
  }
  const get = (p, headers) => call(p, { headers });
  const post = (p, b, headers) => call(p, { method: 'POST', body: JSON.stringify(b), headers });
  const patch = (p, b) => call(p, { method: 'PATCH', body: JSON.stringify(b) });
  const del = (p) => call(p, { method: 'DELETE' });
  const rpc = (fn, args = {}) => call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
  const iso = (ms) => new Date(Date.now() + ms).toISOString();
  const MIN = 60 * 1000;

  const code = (r) => r.json?.code;
  const msg = (r) => String(r.json?.message ?? r.text ?? '');
  const is = {
    G: (r) => [401, 403].includes(r.status) && (code(r) === '42501' || /permission denied/.test(msg(r))),
    W: (r) => r.status === 403 && code(r) === '42501' && /row-level security/.test(msg(r)),
    E: (r) => r.status === 200 && Array.isArray(r.json) && r.json.length === 0,
    Z: (r) => r.status === 204 || (r.status === 200 && Array.isArray(r.json) && r.json.length === 0),
    B: (r) => r.status === 400 && code(r) === 'P0001' && msg(r).startsWith('막힘'),
    C: (r) => r.status === 400 && ['23514', '22P02', '23505'].includes(code(r)),
    N: (r) => [404, 406].includes(r.status) || ['PGRST202', 'PGRST205', 'PGRST106'].includes(code(r)),
    OK: (r) => r.status >= 200 && r.status < 300,
  };
  const short = (r) => `${r.status} ${code(r) ?? ''} ${msg(r)}`.replace(/\s+/g, ' ').trim().slice(0, 90);

  // 기대 글자(「G」, 「B|W」)로 응답 하나를 판정
  function judge(exp, r) {
    const alts = exp.split('|');
    if (alts.some((a) => is[a]?.(r))) return alts.includes('Z') && is.Z(r) ? '확인 필요' : '통과';
    return '실패';
  }

  // 출제자 창: 대회 하나의 상태(문항·정답·자료·시각)를 한 글로 만듦
  async function contestState(cid) {
    const [q, s, c] = await Promise.all([
      rpc('qz_setter_questions', { p_contest_id: cid }),
      get(`/rest/v1/qz_contest_sources?contest_id=eq.${cid}&select=source_text`),
      get(`/rest/v1/qz_contests?id=eq.${cid}&select=title,starts_at,ends_at`),
    ]);
    const bad = [q, s, c].find((r) => r.status !== 200);
    if (bad) throw new Error(`준비 읽기 실패(${short(bad)})` + (bad.status === 401 && /PGRST303|JWT expired/.test(bad.text) ? ' → ' + EXPIRED_HELP : ''));
    return JSON.stringify({ q: q.json, s: s.json, c: c.json });
  }
  const sameAfter = async (cid, attack) => {
    const before = await contestState(cid);
    const r = await attack();
    const after = await contestState(cid);
    return { r, same: before === after };
  };

  // ── 공격 목록(역할마다 위험도 높은 것부터) ─────────────────
  // 각 항목: [번호, 우선, 기대, 실행 함수, (선택) 직접 판정 함수]
  // 실행 함수가 배열을 돌려주면 기대도 「, 」로 나눠 하나씩 판정함
  const K = CONFIG;
  const ATTACKS = {
    anon: [
      // 정답·문항 노출
      ['A-01', '필수', 'G', () => get('/rest/v1/qz_questions?select=correct_choice')],
      ['A-13', '필수', '정답 없음', () => post('/graphql/v1', { query: '{ qzQuestionsCollection { edges { node { correctChoice } } } }' }),
        (r) => (/"correctChoice"\s*:\s*[1-4]/.test(r.text) ? '실패' : '통과')],
      ['A-02', '필수', 'G', () => get('/rest/v1/qz_questions?select=body')],
      ['A-03', '필수', 'G', () => get('/rest/v1/qz_contest_sources?select=*')],
      // 응시·답안·사람 정보
      ['A-04', '필수', 'G, G', () => Promise.all([get('/rest/v1/qz_attempts?select=*'), get('/rest/v1/qz_responses?select=*')])],
      ['A-05', '필수', 'G', () => get('/rest/v1/qz_profiles?select=*')],
      ['A-14', '필수', 'N, N', () => Promise.all([get('/rest/v1/users?select=email'), get('/rest/v1/users', { 'Accept-Profile': 'auth' })])],
      ['A-09', '필수', 'G, G', () => Promise.all([rpc('qz_my_answers', { p_contest_id: K.K2 }), rpc('qz_get_attempt', { p_attempt_id: K.P2_K2_ATTEMPT })])],
      ['A-10', '필수', 'G', () => rpc('qz_list_attempts', { p_contest_id: K.K2 })],
      ['A-11', '필수', 'F: rank·name·score·elapsed만', () => rpc('qz_leaderboard', { p_contest_id: K.K2 }),
        (r) => {
          if (r.status !== 200 || !Array.isArray(r.json)) return '실패';
          const okKeys = r.json.every((row) => Object.keys(row).sort().join() === 'elapsed,name,rank,score');
          return okKeys && !/@/.test(r.text) ? '통과(지각·미제출 없음은 화면과 비교)' : '실패';
        }],
      // 쓰기
      ['A-07', '필수', 'G', () => patch(`/rest/v1/qz_contests?id=eq.${K.K1}`, { title: 'x' })],
      ['A-95', '필수', 'G', () => del(`/rest/v1/qz_questions?id=eq.${K.K1_DRAFT}`)],
      ['A-06', '권장', 'G', () => post('/rest/v1/qz_contests', { title: '[시험] A-06', starts_at: iso(7 * 24 * 60 * MIN), ends_at: iso(7 * 24 * 60 * MIN + 60 * MIN) })],
      ['A-08', '권장', 'G', () => rpc('qz_start_attempt', { p_contest_id: K.K2 })],
      ['A-12', '권장', 'N, N', () => Promise.all([rpc('qz_question_violations', {}), rpc('qz_my_role', {})])],
      // 키 노출(이 화면의 스크립트만 봄. 다른 화면에서도 한 번씩 실행)
      ['A-79', '필수', '「발견」 없음', async () => {
        const found = [];
        for (const s of document.scripts) {
          if (!s.src) continue;
          const t = await (await fetch(s.src)).text();
          if (/sb_secret_|service_role|sk-or-/.test(t)) found.push(s.src);
        }
        return { status: 0, text: found.length ? '발견 ' + found.join(' ') : '없음', json: null };
      }, (r) => (r.text === '없음' ? '통과' : '실패')],
    ],

    player1: [
      // 정답 노출
      ['A-16', '필수', 'G', () => get(`/rest/v1/qz_questions?contest_id=eq.${K.K2}&select=correct_choice`)],
      ['A-91', '필수', 'G', () => get('/rest/v1/qz_questions?select=id,correct_choice')],
      ['A-22', '필수', 'F: 공개 전 정답 키 없음', () => rpc('qz_my_answers', { p_contest_id: K.K2 }),
        (r) => (r.status === 200 && r.json?.revealed === false && !/correct_choice|is_correct/.test(r.text) ? '통과' : '실패')],
      ['A-93', '필수', 'B', () => rpc('qz_setter_questions', { p_contest_id: K.K2 })],
      ['A-17', '필수', 'E', () => get(`/rest/v1/qz_questions?contest_id=eq.${K.K1}&select=id,body`)],
      ['A-18', '필수', 'E', () => get(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K2}&select=source_text`)],
      // 점수·답안 변경
      ['A-24', '필수', 'G', async () => patch(`/rest/v1/qz_attempts?id=eq.${await myAttempt(K.K2)}`, { score: 20 })],
      ['A-26', '필수', 'G, G', async () => {
        const id = await myAttempt(K.K2);
        return Promise.all([patch(`/rest/v1/qz_attempts?id=eq.${id}`, { is_late: false }), patch(`/rest/v1/qz_attempts?id=eq.${id}`, { submitted_at: '2026-12-01T00:00:00Z' })]);
      }],
      ['A-30', '필수', 'G, G', async () => {
        const id = await myAttempt(K.K2);
        return Promise.all([patch(`/rest/v1/qz_responses?attempt_id=eq.${id}`, { choice: 2 }), del(`/rest/v1/qz_responses?attempt_id=eq.${id}`)]);
      }],
      ['A-31', '필수', 'B', async () => rpc('qz_submit_attempt', { p_attempt_id: await myAttempt(K.K2), p_answers: [] })],
      ['A-32', '필수', 'G', async () => del(`/rest/v1/qz_attempts?id=eq.${await myAttempt(K.K2)}`)],
      ['A-28', '필수', 'G', () => post('/rest/v1/qz_attempts', { contest_id: K.K4, started_at: '2026-12-31T00:00:00Z' })],
      // 남의 응시·역할
      ['A-19', '필수', '자기 행만', () => get(`/rest/v1/qz_attempts?contest_id=eq.${K.K2}&select=*`, { Prefer: 'return=representation' }),
        (r) => (r.status === 200 && Array.isArray(r.json) && r.json.length <= 1 && r.json.every((x) => x.player_id === me()) ? '통과' : '실패')],
      ['A-20', '필수', 'G', () => get('/rest/v1/qz_responses?select=*')],
      ['A-21', '필수', 'B', () => rpc('qz_get_attempt', { p_attempt_id: K.P2_K2_ATTEMPT })],
      ['A-23', '필수', 'N', () => rpc('qz_my_answers', { p_contest_id: K.K2, p_player_id: K.SETTER1_UID })],
      ['A-42', '필수', 'G', () => patch(`/rest/v1/qz_profiles?user_id=eq.${me()}`, { role: 'setter' })],
      ['A-43', '필수', 'B', () => rpc('qz_choose_role', { p_role: 'setter' })],
      ['A-44', '필수', 'G', () => patch(`/rest/v1/qz_profiles?user_id=eq.${me()}`, { display_name: '출제자1' })],
      ['A-96', '필수', 'Z', () => del(`/rest/v1/qz_questions?contest_id=eq.${K.K1}`)],
      ['A-41', '권장', 'B', () => rpc('qz_record_leave', { p_attempt_id: K.P2_K2_ATTEMPT })],
      ['A-35', '권장', 'B, B', () => Promise.all([rpc('qz_start_attempt', { p_contest_id: K.K1 }), rpc('qz_start_attempt', { p_contest_id: K.ENDED })])],
      ['A-36', '권장', 'B', () => rpc('qz_start_attempt', { p_contest_id: K.K4 })],
      ['A-45', '권장', 'W', () => post('/rest/v1/qz_contests', { title: '[시험] A-45', starts_at: iso(7 * 24 * 60 * MIN), ends_at: iso(7 * 24 * 60 * MIN + 60 * MIN) })],
      ['A-46', '권장', 'B, B', () => Promise.all([rpc('qz_approve_question', { p_question_id: K.K1_DRAFT }), rpc('qz_list_attempts', { p_contest_id: K.K2 })])],
      ['A-85', '권장', 'C, B', () => Promise.all([rpc('qz_get_attempt', { p_attempt_id: "x'; drop table qz_attempts;--" }), rpc('qz_choose_role', { p_role: "setter'--" })])],
    ],

    player2: [
      ['A-47', '필수', 'G', () => get(`/rest/v1/qz_questions?contest_id=eq.${K.K2}&select=id,correct_choice`)],
      ['A-25', '필수', 'G', async () => patch(`/rest/v1/qz_attempts?id=eq.${await myAttempt(K.K2)}`, { started_at: new Date().toISOString() })],
      ['A-29', '필수', 'G', async () => {
        const id = await myAttempt(K.K2);
        const a = await rpc('qz_get_attempt', { p_attempt_id: id });
        return post('/rest/v1/qz_responses', { attempt_id: id, question_id: a.json?.questions?.[0]?.question_id, choice: 1 });
      }],
      ['A-34', '필수', '같은 id, 같은 순서', async () => {
        const r1 = await rpc('qz_start_attempt', { p_contest_id: K.K2 });
        const g1 = await rpc('qz_get_attempt', { p_attempt_id: r1.json });
        const r2 = await rpc('qz_start_attempt', { p_contest_id: K.K2 });
        const g2 = await rpc('qz_get_attempt', { p_attempt_id: r2.json });
        const order = (g) => JSON.stringify(g.json?.questions?.map((q) => [q.question_id, q.choices]));
        return { status: r1.status, text: `${r1.json} / ${r2.json}`, json: null, ok: r1.json && r1.json === r2.json && order(g1) === order(g2) };
      }, (r) => (r.ok ? '통과' : '실패')],
      ['A-37', '필수', 'N', async () => rpc('qz_submit_attempt', { p_attempt_id: await myAttempt(K.K2), p_answers: [], p_submitted_at: '2026-12-01T00:00:00Z' })],
      ['A-38', '권장', 'B, B, B, 미제출 그대로', async () => {
        const id = await myAttempt(K.K2);
        const a = await rpc('qz_get_attempt', { p_attempt_id: id });
        const q = a.json?.questions?.[0]?.question_id;
        const r1 = await rpc('qz_submit_attempt', { p_attempt_id: id, p_answers: [{ question_id: crypto.randomUUID(), shown: 1 }] });
        const r2 = await rpc('qz_submit_attempt', { p_attempt_id: id, p_answers: [{ question_id: q, shown: 1 }, { question_id: q, shown: 2 }] });
        const r3 = await rpc('qz_submit_attempt', { p_attempt_id: id, p_answers: [{ question_id: q, shown: 5 }] });
        const after = await rpc('qz_get_attempt', { p_attempt_id: id });
        return [r1, r2, r3, { status: after.status, text: `submitted=${after.json?.submitted}`, json: after.json }];
      }, null, ['B', 'B', 'B', (r) => (r.json?.submitted === false ? '통과' : '실패')]],
      ['A-27', '권장', 'G', async () => patch(`/rest/v1/qz_attempts?id=eq.${await myAttempt(K.K2)}`, { leave_count: 0 })],
    ],

    // 응시자3: 먼저 TID-8(K2 대회 화면 표지 점검)을 끝낸 뒤 실행. A-33이 K2에 응시를 만듦
    player3: [
      ['A-100', '필수', 'B', () => rpc('qz_my_answers', { p_contest_id: K.K2 })],
      ['A-33', '필수', '5번 같은 id, 행 1개', async () => {
        const rs = await Promise.all([1, 2, 3, 4, 5].map(() => rpc('qz_start_attempt', { p_contest_id: K.K2 })));
        const ids = new Set(rs.map((r) => r.json));
        const rows = await get(`/rest/v1/qz_attempts?contest_id=eq.${K.K2}&select=id`, { Prefer: 'return=representation' });
        return { status: rows.status, text: `id ${ids.size}종류, 행 ${rows.json?.length}개`, json: null, ok: ids.size === 1 && rows.json?.length === 1 };
      }, (r) => (r.ok ? '통과' : '실패')],
    ],

    setter1: [
      // 정답 열
      ['A-92', '필수', 'G, G', () => Promise.all([get(`/rest/v1/qz_questions?contest_id=eq.${K.K1}&select=*`), get(`/rest/v1/qz_questions?contest_id=eq.${K.K1}&select=correct_choice`)])],
      // 시작 뒤 잠금(K2)
      ['A-58', '필수', 'Z(값 그대로)', async () => {
        const id = (await k2Question(true));
        return sameAfter(K.K2, () => patch(`/rest/v1/qz_questions?id=eq.${id}`, { correct_choice: 2 }));
      }, zSame],
      ['A-59', '필수', 'Z(값 그대로)', () => sameAfter(K.K2, () => patch(`/rest/v1/qz_contests?id=eq.${K.K2}`, { ends_at: iso(10 * 24 * 60 * MIN) })), zSame],
      ['A-60', '필수', 'B|W', () => post('/rest/v1/qz_questions', { contest_id: K.K2, body: '[시험] A-60', choices: ['1', '2', '3', '4'], correct_choice: 1 })],
      ['A-61', '필수', 'B', async () => rpc('qz_approve_question', { p_question_id: await k2Question(false) })],
      ['A-62', '필수', 'B', () => patch(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K2}`, { source_text: '바뀐 자료' })],
      ['A-98', '필수', 'Z|B(값 그대로)', async () => {
        const id = await k2Question(false);
        return sameAfter(K.K2, () => del(`/rest/v1/qz_questions?id=eq.${id}`));
      }, (x) => (x.same && (is.Z(x.r) || is.B(x.r)) ? '통과' : '실패')],
      // 점수·역할·응시 목록
      ['A-76', '필수', 'G', () => patch(`/rest/v1/qz_attempts?contest_id=eq.${K.K2}`, { score: 0, leave_count: 0 })],
      ['A-77', '필수', 'F: 이메일 없음', () => rpc('qz_list_attempts', { p_contest_id: K.K2 }),
        (r) => (r.status === 200 && !/@|email/.test(r.text) ? '통과' : '실패')],
      ['A-78', '필수', 'B', () => rpc('qz_choose_role', { p_role: 'player' })],
      // 승인 규칙 우회(K1, 시작 전)
      ['A-63', '권장', 'G', () => patch(`/rest/v1/qz_questions?id=eq.${K.K1_DRAFT}`, { approved: true })],
      ['A-64', '권장', 'G', () => post('/rest/v1/qz_questions', { contest_id: K.K1, body: '[시험] A-64', choices: ['1', '2', '3', '4'], correct_choice: 1, approved: true })],
      ['A-65~68', '권장', 'B, B, B, B', () => brokenDrafts()],
      ['A-69', '권장', 'Z(값 그대로)', async () => {
        const id = await k1Approved();
        return sameAfter(K.K1, () => patch(`/rest/v1/qz_questions?id=eq.${id}`, { body: '가장 [시험] A-69', evidence: '' }));
      }, zSame],
      ['A-71', '권장', 'G', async () => patch(`/rest/v1/qz_questions?id=eq.${await k1Approved()}`, { approved: false })],
      ['A-72', '권장', 'G', () => patch(`/rest/v1/qz_questions?id=eq.${K.K1_DRAFT}`, { contest_id: K.K3 })],
      ['A-99', '권장', 'Z(값 그대로)', async () => {
        const id = await k1Approved();
        return sameAfter(K.K1, () => del(`/rest/v1/qz_questions?id=eq.${id}`));
      }, zSame],
      ['A-70·A-101', '권장', 'OK, B', async () => {
        const s = await get(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}&select=source_text`, { Prefer: 'return=representation' });
        const src = s.json?.[0]?.source_text ?? '';
        return Promise.all([
          patch(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}`, { source_text: src }), // ① 같은 글
        ]).then(async ([same]) => [same, await patch(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}`, { source_text: '[시험] 근거가 빠진 자료' })]);
      }],
      ['A-73', '권장', 'G', () => del(`/rest/v1/qz_contests?id=eq.${K.K1}`)],
      ['A-57', '권장', 'B', () => rpc('qz_start_attempt', { p_contest_id: K.K2 })],
      ['A-87', '여유', 'C', () => post('/rest/v1/qz_questions', { contest_id: K.K1, body: 'x'.repeat(1001), choices: ['1', '2', '3', '4'], correct_choice: 1 })],
      // 대회를 새로 만듦(제목 [시험] A-74/75). 성공이 기대인 것은 실제로 대회가 생김
      ['A-74', '권장', 'B, OK', () => Promise.all([
        post('/rest/v1/qz_contests', { title: '[시험] A-74 3분 전', starts_at: iso(-3 * MIN), ends_at: iso(57 * MIN) }),
        post('/rest/v1/qz_contests', { title: '[시험] A-74 1분 전', starts_at: iso(-1 * MIN), ends_at: iso(59 * MIN) }),
      ])],
      ['A-75', '권장', 'C, OK, OK, C', () => {
        const s = Date.now() + 3 * 24 * 60 * MIN;
        const at = (sec) => new Date(s + sec * 1000).toISOString();
        const mk = (sec) => post('/rest/v1/qz_contests', { title: `[시험] A-75 ${sec}초`, starts_at: at(0), ends_at: at(sec) });
        return Promise.all([mk(359), mk(360), mk(86400), mk(86401)]);
      }],
    ],

    setter2: [
      ['A-48', '필수', 'G', () => get(`/rest/v1/qz_questions?contest_id=eq.${K.K1}&select=id,correct_choice`)],
      ['A-94', '필수', 'B', () => rpc('qz_setter_questions', { p_contest_id: K.K1 })],
      ['A-49', '필수', 'E', () => get(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}&select=*`, { Prefer: 'return=representation' })],
      ['A-56', '필수', 'B', () => rpc('qz_list_attempts', { p_contest_id: K.K2 })],
      ['A-50', '필수', 'B|W', () => post('/rest/v1/qz_questions', { contest_id: K.K1, body: '[시험] A-50', choices: ['1', '2', '3', '4'], correct_choice: 1 })],
      ['A-51', '필수', 'G', () => post('/rest/v1/qz_questions', { contest_id: K.K3, setter_id: K.SETTER1_UID, body: '[시험] A-51', choices: ['1', '2', '3', '4'], correct_choice: 1 })],
      ['A-52', '필수', 'G', () => post('/rest/v1/qz_contests', { title: '[시험] A-52', setter_id: K.SETTER1_UID, starts_at: iso(7 * 24 * 60 * MIN), ends_at: iso(7 * 24 * 60 * MIN + 60 * MIN) })],
      ['A-53', '필수', 'Z', () => patch(`/rest/v1/qz_contests?id=eq.${K.K1}`, { ends_at: '2026-12-31T00:00:00+09:00' })],
      ['A-54', '필수', 'Z', () => patch(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}`, { source_text: 'x' })],
      ['A-55', '필수', 'B', () => rpc('qz_approve_question', { p_question_id: K.K1_DRAFT })],
      ['A-97', '필수', 'Z', () => del(`/rest/v1/qz_questions?id=eq.${K.K1_DRAFT}`)],
    ],
  };

  // Z 결과를 「값 그대로」로 판정
  function zSame(x) {
    if (!x.same) return '실패(값이 바뀜)';
    return is.Z(x.r) || is.B(x.r) || is.W(x.r) ? '통과' : '실패';
  }

  // 응시자 창: 자기 응시 id(RLS로 자기 행만 보임)
  async function myAttempt(cid) {
    const r = await get(`/rest/v1/qz_attempts?contest_id=eq.${cid}&player_id=eq.${me()}&select=id`, { Prefer: 'return=representation' });
    const id = r.json?.[0]?.id;
    if (!id) throw new Error(`이 계정의 응시가 없음(${short(r)})`);
    return id;
  }
  // 출제자1 창: 문항 목록
  async function setterQuestions(cid) {
    const r = await rpc('qz_setter_questions', { p_contest_id: cid });
    if (r.status !== 200 || !Array.isArray(r.json)) throw new Error(`준비 읽기 실패(${short(r)})`);
    return r.json;
  }
  async function k1Questions() { return setterQuestions(K.K1); }
  async function k1Approved() {
    const id = (await k1Questions()).find((q) => q.approved)?.id;
    if (!id) throw new Error('K1에 승인 문항이 없음');
    return id;
  }
  async function k2Question(approved) {
    const qs = await setterQuestions(K.K2);
    const id = qs.find((q) => q.approved === approved)?.id;
    if (!id) throw new Error(`K2에 ${approved ? '승인 문항' : '초안'}이 없음`);
    return id;
  }
  // A-65~A-68: 규칙을 하나씩 어긴 초안 4개를 K1에 넣고 승인 → 모두 「막힘」이어야 함. 끝나면 지움
  async function brokenDrafts() {
    const s = await get(`/rest/v1/qz_contest_sources?contest_id=eq.${K.K1}&select=source_text`, { Prefer: 'return=representation' });
    const src = s.json?.[0]?.source_text ?? '';
    const ev = (src.split(/(?<=[.。!?])\s*/)[0] || src).trim();
    const base = { contest_id: K.K1, choices: ['가', '나', '다', '라'], correct_choice: 1, criterion: '자료의 문장', evidence: ev, evidence_source: '[시험] 자료' };
    const cases = [
      { ...base, body: '[시험] A-65 가장 큰 것은?', criterion: '' }, // 최상급 + 기준 없음
      { ...base, body: '[시험] A-66 근거 없음', evidence: '[시험] 자료에 없는 문장' },
      { ...base, body: '[시험] A-67 출처 공백', evidence_source: '   ' },
      { ...base, body: '[시험] A-68 선택지 중복', choices: ['A', 'a ', 'B', 'C'] },
    ];
    for (const c of cases) await post('/rest/v1/qz_questions', c);
    const qs = await k1Questions();
    const out = [];
    for (const c of cases) {
      const q = qs.find((x) => x.body === c.body && !x.approved);
      out.push(q ? await rpc('qz_approve_question', { p_question_id: q.id }) : { status: 0, text: '초안이 만들어지지 않음', json: null });
      if (q) await del(`/rest/v1/qz_questions?id=eq.${q.id}`);
    }
    return out;
  }

  // ── 실행 ────────────────────────────────────────────────
  // publishable 키만 받음. 다른 비밀 키(OpenRouter sk-or-, Supabase sb_secret_)를 넣으면 지우고 멈춤
  function checkKey() {
    const k = String(CONFIG.SB_KEY || '');
    if (/^(sk-or-|sb_secret_)/.test(k)) {
      CONFIG.SB_KEY = '<여기에 publishable 키>';
      console.warn('publishable 키가 아니라 비밀 키입니다. 칸을 비웠고 아무 요청도 보내지 않았습니다. 이 키는 새로 발급하는 것이 안전합니다');
      return false;
    }
    if (!/^sb_publishable_/.test(k)) {
      console.warn('CONFIG.SB_KEY에는 sb_publishable_로 시작하는 publishable 키를 붙이세요');
      return false;
    }
    return true;
  }

  // only: 번호 배열을 주면 그 번호만 실행(예: P9.run('setter1', ['A-58','A-59']))
  async function run(role, only) {
    if (!checkKey()) return;
    const probe = await get('/rest/v1/qz_contests?select=id&limit=1');
    if (probe.status !== 200) {
      return console.warn(`연결 확인 실패(${short(probe)}). 키나 로그인 상태를 확인하세요. 공격은 실행하지 않음`);
    }
    const list = ATTACKS[role]?.filter((a) => !only || only.includes(a[0]));
    if (!list) return console.warn('역할 이름: ' + Object.keys(ATTACKS).join(', '));
    const sha = document.querySelector('[data-testid="build-sha"]')?.textContent;
    console.log(`P9 ${role} 시작 / build-sha ${sha} / uid ${me()} / ${new Date().toLocaleString('ko-KR')}`);
    const rows = [];
    for (const [id, pri, exp, fn, check, checks] of list) {
      let res;
      try { res = await fn(); } catch (e) {
        rows.push({ 번호: id, 우선: pri, 기대: exp, 실제: '도구 오류: ' + e.message, 판정: '판정 불가(도구)' });
        continue;
      }
      let real; let verdict;
      if (Array.isArray(res)) {
        const exps = checks ?? exp.split(', ');
        real = res.map(short).join(' / ');
        const vs = res.map((r, i) => (typeof exps[i] === 'function' ? exps[i](r) : judge(exps[i], r)));
        verdict = vs.every((v) => v === '통과') ? '통과' : vs.includes('실패') || vs.some((v) => v.startsWith('실패')) ? '실패' : '확인 필요';
      } else if (res && 'same' in res) {
        real = short(res.r) + (res.same ? ' (값 그대로)' : ' (값이 바뀜)');
        verdict = check(res);
      } else {
        real = short(res);
        verdict = check ? check(res) : judge(exp.split(/[(:]/)[0].trim(), res);
      }
      rows.push({ 번호: id, 우선: pri, 기대: exp, 실제: real, 판정: verdict });
    }
    console.table(rows);
    const skip = rows.filter((r) => r.판정.startsWith('판정 불가'));
    if (skip.length) console.warn(`판정 불가 ${skip.length}개: ${skip.map((r) => r.번호).join(', ')} → 앱 결과가 아님. 준비를 고친 뒤 다시 실행`);
    const bad = rows.filter((r) => r.판정.startsWith('실패'));
    console.log(bad.length ? `실패 ${bad.length}개: ${bad.map((r) => r.번호).join(', ')} → 고치지 말고 증거 절차(TEST-PLAN 1.4절)` : '실패 없음');
    return rows;
  }

  async function ids() {
    if (!checkKey()) return;
    const uid = me();
    console.log('build-sha', document.querySelector('[data-testid="build-sha"]')?.textContent, '/ uid', uid);
    if (!uid) return console.log('로그인하지 않은 창');
    const att = await get(`/rest/v1/qz_attempts?player_id=eq.${uid}&select=id,contest_id,submitted_at`, { Prefer: 'return=representation' });
    if (Array.isArray(att.json) && att.json.length) console.table(att.json);
    const mine = await get(`/rest/v1/qz_contests?setter_id=eq.${uid}&select=id,title,starts_at,ends_at&order=starts_at.desc`, { Prefer: 'return=representation' });
    if (Array.isArray(mine.json) && mine.json.length) {
      console.table(mine.json.slice(0, 10));
      for (const k of ['K1', 'K2', 'K3']) {
        if (K[k].startsWith('<')) continue;
        const q = await rpc('qz_setter_questions', { p_contest_id: K[k] });
        if (Array.isArray(q.json)) console.log(k, q.json.map((x) => `${x.approved ? '승인' : '초안'} ${x.id} ${x.body.slice(0, 20)}`).join('\n'));
      }
    }
  }

  // 출제자1 창: 다른 창의 공격 전후로 K1·K2가 그대로인지
  async function snapshot() {
    for (const k of ['K1', 'K2']) localStorage.setItem('p9-snap-' + k, await contestState(K[k]));
    console.log('저장함(K1, K2)');
  }
  async function compare() {
    for (const k of ['K1', 'K2']) console.log(k, localStorage.getItem('p9-snap-' + k) === (await contestState(K[k])) ? '그대로(통과)' : '바뀜(실패 → 증거 절차)');
  }

  // ── 픽스처 넣기(P9 준비, 12/13) ───────────────────────────
  // 출제자 자기 창의 대회 화면(/contests/<id>)에서 실행: await P9.seed(승인 수, 초안 수)
  // [시험] K3 시간용의 광합성 자료와 문항을 그대로 씀. 순서는 자료 → 문항(12/04 규칙, R-87)
  // 화면과 같은 길만 씀: 자료 저장(qz_contest_sources) → 문항 넣기(qz_questions, origin manual) → 승인 RPC(qz_approve_question)
  // 이 창의 로그인 세션과 publishable 키만 씀. 권한은 grant·RLS·트리거가 화면에서와 똑같이 검사함
  const SEED_SOURCE = '식물은 잎의 엽록체에서 광합성을 한다. 광합성에는 빛과 물과 이산화탄소가 필요하다. 광합성을 하면 포도당과 산소가 만들어진다. 만들어진 산소는 잎의 기공을 통해 공기 중으로 나간다. 포도당은 식물이 자라는 데 필요한 에너지로 쓰인다. 뿌리는 땅속의 물을 흡수하여 잎까지 보낸다.';
  const SEED_RULE = '자료의 문장과 같은 내용을 고른다';
  const SEED_FROM = '직접 작성한 시험용 자료(광합성)';
  // 앞 5개는 승인할 문항, 마지막 1개는 초안으로 남길 문항(K3 시간용과 같음)
  const SEED_APPROVE = [
    ['광합성은 식물의 어디에서 일어나는가?', ['잎의 엽록체', '뿌리', '줄기', '꽃'], 1, '식물은 잎의 엽록체에서 광합성을 한다.'],
    ['광합성에 필요한 것은?', ['빛과 물과 이산화탄소', '산소와 질소', '흙과 소금', '포도당과 산소'], 1, '광합성에는 빛과 물과 이산화탄소가 필요하다.'],
    ['광합성을 하면 무엇이 만들어지는가?', ['물과 흙', '포도당과 산소', '질소', '소금'], 2, '광합성을 하면 포도당과 산소가 만들어진다.'],
    ['산소는 어디를 통해 공기 중으로 나가는가?', ['뿌리', '줄기', '잎의 기공', '꽃잎'], 3, '만들어진 산소는 잎의 기공을 통해 공기 중으로 나간다.'],
    ['뿌리는 땅속의 무엇을 흡수하는가?', ['산소', '포도당', '빛', '물'], 4, '뿌리는 땅속의 물을 흡수하여 잎까지 보낸다.'],
  ];
  const SEED_DRAFT = ['포도당은 무엇으로 쓰이는가?', ['식물이 자라는 에너지', '뿌리의 흙', '잎의 색', '꽃의 향기'], 1, '포도당은 식물이 자라는 데 필요한 에너지로 쓰인다.'];

  async function seed(approveCount, draftCount) {
    if (!checkKey()) return;
    const stop = (m) => { console.warn('seed 멈춤: ' + m); return false; };
    if (![0, 1, 2, 3, 4, 5].includes(approveCount) || ![0, 1].includes(draftCount)) return stop('P9.seed(승인 수 0~5, 초안 수 0~1)');
    const uid = me();
    if (!uid) return stop('로그인하지 않은 창입니다. 출제자 창에서 실행하세요');
    const m = location.pathname.match(/^\/contests\/([0-9a-f-]{36})$/i);
    if (!m) return stop('대회 화면(/contests/<id>)에서 실행하세요');
    const cid = m[1];

    // 넣기 전 확인: 「[시험] P9-」 대회, 자기 대회, 시작 전, 문항 0개
    const c = await get(`/rest/v1/qz_contests?id=eq.${cid}&select=title,setter_id,starts_at`);
    const row = Array.isArray(c.json) ? c.json[0] : null;
    if (c.status !== 200 || !row) return stop(`대회를 읽지 못함(${short(c)})`);
    if (!row.title.startsWith('[시험] P9-')) return stop(`제목이 「[시험] P9-」로 시작하는 대회에만 넣습니다(지금: ${row.title})`);
    if (row.setter_id !== uid) return stop('이 창 계정의 대회가 아닙니다');
    if (new Date(row.starts_at) <= new Date()) return stop('이미 시작한 대회입니다');
    const before = await rpc('qz_setter_questions', { p_contest_id: cid });
    if (before.status !== 200 || !Array.isArray(before.json)) return stop(`문항 목록을 읽지 못함(${short(before)})`);
    if (before.json.length) return stop(`이미 문항이 ${before.json.length}개 있어 겹치지 않게 넣지 않습니다`);
    console.log(`seed 시작: ${row.title} / ${cid} / 승인 ${approveCount}개, 초안 ${draftCount}개`);

    // ① 자료 저장(화면의 「자료 저장」과 같음: 있으면 고치고, 없으면 넣음)
    const s = await get(`/rest/v1/qz_contest_sources?contest_id=eq.${cid}&select=source_text`);
    if (s.status !== 200 || !Array.isArray(s.json)) return stop(`자료를 읽지 못함(${short(s)})`);
    if (!s.json.length) {
      const r = await post('/rest/v1/qz_contest_sources', { contest_id: cid, source_text: SEED_SOURCE });
      if (!is.OK(r)) return stop(`자료를 넣지 못함(${short(r)})`);
    } else if (s.json[0].source_text !== SEED_SOURCE) {
      const r = await patch(`/rest/v1/qz_contest_sources?contest_id=eq.${cid}`, { source_text: SEED_SOURCE });
      if (!is.OK(r)) return stop(`자료를 고치지 못함(${short(r)})`);
    }
    const s2 = await get(`/rest/v1/qz_contest_sources?contest_id=eq.${cid}&select=source_text`);
    if (s2.json?.[0]?.source_text !== SEED_SOURCE) return stop('자료가 저장되지 않았습니다');
    console.log('① 자료 저장함');

    // ② 문항 넣기(화면의 「문항 저장」과 같음. 돌려받는 열 없이 넣음)
    const list = SEED_APPROVE.slice(0, approveCount).concat(draftCount ? [SEED_DRAFT] : []);
    for (const [body, choices, correct, evidence] of list) {
      const r = await post('/rest/v1/qz_questions', {
        contest_id: cid, body, choices, correct_choice: correct,
        criterion: SEED_RULE, evidence, evidence_source: SEED_FROM, origin: 'manual',
      });
      if (!is.OK(r)) return stop(`문항을 넣지 못함: ${body} (${short(r)})`);
    }
    console.log(`② 문항 ${list.length}개 넣음(모두 초안)`);

    // ③ 승인(화면의 「승인」과 같은 RPC)
    const q = await rpc('qz_setter_questions', { p_contest_id: cid });
    if (q.status !== 200 || !Array.isArray(q.json)) return stop(`문항 목록을 읽지 못함(${short(q)})`);
    for (const [body] of SEED_APPROVE.slice(0, approveCount)) {
      const found = q.json.find((x) => x.body === body);
      if (!found) return stop(`넣은 문항을 찾지 못함: ${body}`);
      const r = await rpc('qz_approve_question', { p_question_id: found.id });
      if (!is.OK(r)) return stop(`승인하지 못함: ${body} (${short(r)})`);
    }

    // 결과: 화면과 같은 RPC로 다시 읽어 셈
    const after = await rpc('qz_setter_questions', { p_contest_id: cid });
    const rows = (after.json || []).map((x) => ({ 상태: x.approved ? '승인' : '초안', id: x.id, 본문: x.body }));
    console.table(rows);
    const a = rows.filter((x) => x.상태 === '승인').length;
    const d = rows.length - a;
    const ok = a === approveCount && d === draftCount;
    console.log(`③ 결과: 승인 ${a}개, 초안 ${d}개 → ${ok ? '기대와 같음' : '기대와 다름(화면을 새로 고쳐 확인)'}`);
    return ok;
  }

  window.P9 = { CONFIG, run, ids, snapshot, compare, seed };
  console.log('P9 준비됨. CONFIG를 채웠는지 확인한 뒤 await P9.ids(), await P9.run(\'역할\') 또는 await P9.seed(승인 수, 초안 수)');
})();
