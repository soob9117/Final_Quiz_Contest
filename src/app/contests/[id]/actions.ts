"use server";

// 대회 화면(출제자)의 서버 액션 하나: 단추마다 intent 값으로 나눔(DESIGN 7.2절)
// - source: 자료만 저장(source-save)
// - question: 자료가 바뀌었으면 자료부터 저장하고 문항을 초안으로 저장(question-save)
// - ai: 자료를 저장하고 그 자료로 AI 초안 5개를 만들어 저장(ai-draft, D-11)
// - approve: 초안 승인(question-approve). 규칙 검사는 RPC qz_approve_question과 트리거 T-4가 함
// - delete: 시작 전 초안 삭제(D-06)
// 화면은 숨기기만 하고, 실제로 막는 것은 RLS·트리거·RPC임(공고 2.4절)
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { makeAiDrafts } from "@/lib/ai-draft";

export type QuestionValues = {
  body: string;
  choices: string[];
  correct: string;
  criterion: string;
  evidence: string;
  evidenceSource: string;
};

export type PanelState = { message: string; values?: QuestionValues };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Supabase = Awaited<ReturnType<typeof createClient>>;
type DbError = { message: string; code?: string };

// DB가 「막힘: …」으로 거절하면 그 글을 그대로 보이고, RLS 거절은 막힘 안내로 바꿈
function dbMessage(error: DbError, fallback: string): string {
  if (error.message.startsWith("막힘")) return error.message;
  if (error.code === "42501") return "막힘: 자기 대회에서, 대회 시작 전에만 할 수 있습니다.";
  return fallback;
}

function text(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v : "";
}

export async function setterAction(_prev: PanelState, formData: FormData): Promise<PanelState> {
  const intent = text(formData, "intent");
  const contestId = text(formData, "contest_id");
  if (!UUID.test(contestId)) return { message: "막힘: 대회를 찾을 수 없습니다." };

  const viewer = await getViewer();
  if (!viewer) return { message: "막힘: 로그인이 필요합니다." };
  if (viewer.profile?.role !== "setter") return { message: "막힘: 출제자만 문항을 넣을 수 있습니다." };

  const supabase = await createClient();
  let result: PanelState;
  if (intent === "source") {
    const r = await saveSource(supabase, contestId, text(formData, "source"));
    result = { message: r ?? "저장: 자료를 저장했습니다." };
  } else if (intent === "question") {
    result = await saveQuestion(supabase, contestId, formData);
  } else if (intent === "ai") {
    result = await aiDraft(supabase, contestId, viewer.userId, formData);
  } else if (intent === "approve" || intent === "delete") {
    const questionId = text(formData, "question_id");
    if (!UUID.test(questionId)) return { message: "막힘: 문항을 찾을 수 없습니다." };
    result =
      intent === "approve"
        ? await approveQuestion(supabase, questionId)
        : await deleteQuestion(supabase, questionId);
  } else {
    return { message: "막힘: 알 수 없는 요청입니다." };
  }

  revalidatePath(`/contests/${contestId}`);
  return result;
}

// 양식의 문항 칸 값(막히거나 실패했을 때 칸을 되살리는 데 씀)
function questionValues(formData: FormData): QuestionValues {
  return {
    body: text(formData, "body"),
    choices: [1, 2, 3, 4].map((n) => text(formData, `choice${n}`)),
    correct: text(formData, "correct"),
    criterion: text(formData, "criterion"),
    evidence: text(formData, "evidence"),
    evidenceSource: text(formData, "evidence_source"),
  };
}

// 자료 저장. 막히면 「막힘…」/「실패…」 글을, 성공하면 null을 돌려줌
// 저장된 자료와 글자 그대로 같으면 DB에 쓰지 않고 성공으로 봄(D-23)
async function saveSource(supabase: Supabase, contestId: string, source: string): Promise<string | null> {
  if (source.length > 20000) return "막힘: 자료는 20000자 이하여야 합니다.";

  const { data: saved, error: readError } = await supabase
    .from("qz_contest_sources")
    .select("source_text")
    .eq("contest_id", contestId)
    .maybeSingle();
  if (readError) return "실패: 저장된 자료를 읽지 못했습니다.";

  if (saved) {
    if (saved.source_text === source) return null;
    const { error, count } = await supabase
      .from("qz_contest_sources")
      .update({ source_text: source }, { count: "exact" })
      .eq("contest_id", contestId);
    if (error) return dbMessage(error, "실패: 자료를 저장하지 못했습니다.");
    if (count === 0) return "막힘: 자기 대회의 자료만 저장할 수 있습니다.";
    return null;
  }

  if (source === "") return null;
  const { error } = await supabase.from("qz_contest_sources").insert({ contest_id: contestId, source_text: source });
  if (error) return dbMessage(error, "실패: 자료를 저장하지 못했습니다.");
  return null;
}

async function saveQuestion(supabase: Supabase, contestId: string, formData: FormData): Promise<PanelState> {
  const values = questionValues(formData);
  const blocked = (message: string): PanelState => ({ message, values });

  const body = values.body.trim();
  const choices = values.choices.map((c) => c.trim());
  const correct = Number(values.correct.trim());
  if (body.length < 1 || body.length > 1000) return blocked("막힘: 본문은 1자 이상 1000자 이하여야 합니다.");
  if (choices.some((c) => c.length < 1 || c.length > 300))
    return blocked("막힘: 선택지 4개를 모두 1자 이상 300자 이하로 채워야 합니다.");
  if (!Number.isInteger(correct) || correct < 1 || correct > 4)
    return blocked("막힘: 정답은 선택지 번호 1~4 가운데 하나여야 합니다.");
  if (values.criterion.length > 500) return blocked("막힘: 판단 기준은 500자 이하여야 합니다.");
  if (values.evidence.length > 1000) return blocked("막힘: 근거 문장은 1000자 이하여야 합니다.");
  if (values.evidenceSource.length > 500) return blocked("막힘: 근거의 출처는 500자 이하여야 합니다.");

  // 같은 양식의 자료가 저장된 것과 다르면 자료부터 저장함. 막히면 문항도 저장하지 않음(DESIGN 7.2절)
  const sourceError = await saveSource(supabase, contestId, text(formData, "source"));
  if (sourceError) return blocked(sourceError);

  // 돌려받는 열 없이 넣음(correct_choice는 읽을 수 없는 열, DESIGN 4.3절)
  const { error } = await supabase.from("qz_questions").insert({
    contest_id: contestId,
    body,
    choices,
    correct_choice: correct,
    criterion: values.criterion,
    evidence: values.evidence,
    evidence_source: values.evidenceSource,
    origin: "manual",
  });
  if (error) return blocked(dbMessage(error, "실패: 문항을 저장하지 못했습니다."));
  return { message: "저장: 초안을 저장했습니다. 아래 초안 카드에서 승인하세요." };
}

// AI 초안: 출제자·자기 대회·시작 전인지 먼저 확인한 뒤에만 OpenRouter를 부름(A-81, 크레딧 보호)
// 실패하면 「실패: …」와 손으로 넣는 칸 안내(R-73). 저장은 RLS·트리거 T-4가 다시 막음
async function aiDraft(
  supabase: Supabase,
  contestId: string,
  userId: string,
  formData: FormData,
): Promise<PanelState> {
  const values = questionValues(formData);
  const failed = (reason: string): PanelState => ({
    message: `실패: ${reason}. 위 칸에 손으로 문항을 넣어 주세요.`,
    values,
  });

  const { data: contest } = await supabase
    .from("qz_contests")
    .select("setter_id, starts_at")
    .eq("id", contestId)
    .maybeSingle();
  if (!contest || contest.setter_id !== userId) {
    return { message: "막힘: 자기 대회에서만 AI 초안을 만들 수 있습니다.", values };
  }
  if (new Date(contest.starts_at).getTime() <= Date.now()) {
    return { message: "막힘: 대회가 시작되어 AI 초안을 만들 수 없습니다.", values };
  }

  // 크레딧 보호(12/13 리뷰 S1): 이 대회의 문항(초안+승인)이 20개 이상이면 AI를 부르지 않음. 새 테이블 없이 개수만 셈
  const { count, error: countError } = await supabase
    .from("qz_questions")
    .select("id", { count: "exact", head: true })
    .eq("contest_id", contestId);
  if (countError) return failed("문항 수를 확인하지 못했습니다");
  if ((count ?? 0) >= 20) {
    return { message: "막힘: 이 대회의 문항이 20개 이상이라 AI 초안을 더 만들 수 없습니다.", values };
  }

  const source = text(formData, "source");
  if (source.trim() === "") return failed("자료가 비어 있어 초안을 만들 수 없습니다");

  // 근거 문장을 이 자료로 검사하므로 자료부터 저장함(바뀌었을 때만)
  const sourceError = await saveSource(supabase, contestId, source);
  if (sourceError) return { message: sourceError, values };

  const ai = await makeAiDrafts(source);
  if (!ai.ok) return failed(ai.reason);

  // 5개를 한 번에 넣음(하나라도 막히면 모두 안 들어감). 돌려받는 열 없음(DESIGN 4.3절)
  const { error } = await supabase.from("qz_questions").insert(
    ai.drafts.map((d) => ({
      contest_id: contestId,
      body: d.body,
      choices: d.choices,
      correct_choice: d.correct,
      criterion: d.criterion,
      evidence: d.evidence,
      evidence_source: d.evidenceSource,
      origin: "ai",
    })),
  );
  if (error) {
    const blocked = dbMessage(error, "");
    return blocked ? { message: blocked, values } : failed("AI 초안을 저장하지 못했습니다");
  }
  return {
    message: `저장: AI 초안 ${ai.drafts.length}개를 저장했습니다. 아래 초안 카드에서 확인하고 승인하세요.`,
    values,
  };
}

async function approveQuestion(supabase: Supabase, questionId: string): Promise<PanelState> {
  const { error } = await supabase.rpc("qz_approve_question", { p_question_id: questionId });
  if (error) return { message: dbMessage(error, "실패: 승인하지 못했습니다.") };
  return { message: "승인: 문항을 승인했습니다." };
}

async function deleteQuestion(supabase: Supabase, questionId: string): Promise<PanelState> {
  const { error, count } = await supabase.from("qz_questions").delete({ count: "exact" }).eq("id", questionId);
  if (error) return { message: dbMessage(error, "실패: 초안을 삭제하지 못했습니다.") };
  if (count === 0) return { message: "막힘: 지울 수 없는 문항입니다(승인한 문항이거나 대회가 시작됨)." };
  return { message: "삭제: 초안을 삭제했습니다." };
}
