"use client";

// 대회 화면의 출제자 부분(공고 2.6.4·2.6.5·2.6.10항, DESIGN 7장)
// - source-text와 문항 칸을 한 양식에 두고 단추 셋: source-save(자료만), ai-draft(자료+AI 초안 5개), question-save(자료+문항)
// - source-text는 제어 칸이라 저장 뒤 양식이 초기화되어도 넣은 자료가 남음
// - 초안 카드 하나에 본문 글자와 question-approve를 함께 둠(다른 초안의 본문은 넣지 않음)
// - result는 화면에 하나만 둠(양식과 카드 단추가 같은 상태를 씀)
// - 대회가 시작되면 양식과 단추를 숨김(공고 2.4절). 실제로 막는 것은 DB임
import { useActionState, useState } from "react";
import { setterAction, type PanelState } from "./actions";

export type SetterQuestion = {
  id: string;
  body: string;
  choices: string[];
  correct_choice: number;
  criterion: string;
  evidence: string;
  evidence_source: string;
  origin: string;
  approved: boolean;
};

const initialState: PanelState = { message: "" };

export default function SetterPanel({
  contestId,
  savedSource,
  questions,
  started,
}: {
  contestId: string;
  savedSource: string;
  questions: SetterQuestion[];
  started: boolean;
}) {
  const [state, dispatch, pending] = useActionState(setterAction, initialState);
  const [source, setSource] = useState(savedSource);
  const v = state.values;
  const drafts = questions.filter((q) => !q.approved);
  const approved = questions.filter((q) => q.approved);

  return (
    <section aria-labelledby="setter-title">
      <h2 id="setter-title">자료와 문항(출제자)</h2>

      {started ? (
        <p>대회가 시작되어 자료와 문항을 더하거나, 고치거나, 승인하거나, 지울 수 없습니다.</p>
      ) : (
        <form action={dispatch}>
          <input type="hidden" name="contest_id" value={contestId} />
          <p>
            <label>
              대회의 자료(붙여 넣은 글. 근거 문장은 이 글에서 그대로 따옴)
              <br />
              <textarea
                data-testid="source-text"
                name="source"
                rows={8}
                cols={80}
                maxLength={20000}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
          </p>
          <p>
            <button data-testid="source-save" type="submit" name="intent" value="source" disabled={pending}>
              자료 저장
            </button>{" "}
            <button data-testid="ai-draft" type="submit" name="intent" value="ai" disabled={pending}>
              이 자료로 AI 초안 5개 만들기
            </button>
          </p>
          <p>AI 초안은 20초쯤 걸릴 수 있습니다. 만든 초안도 승인 규칙을 똑같이 거칩니다.</p>

          <fieldset>
            <legend>문항 넣기(저장하면 초안이 됨)</legend>
            <p>
              <label>
                본문
                <br />
                <textarea data-testid="question-body" name="body" rows={3} cols={80} maxLength={1000} defaultValue={v?.body} />
              </label>
            </p>
            {[1, 2, 3, 4].map((n) => (
              <p key={n}>
                <label>
                  선택지 {n}{" "}
                  <input
                    data-testid={`question-choice-${n}`}
                    name={`choice${n}`}
                    type="text"
                    size={60}
                    maxLength={300}
                    defaultValue={v?.choices[n - 1]}
                  />
                </label>
              </p>
            ))}
            <p>
              <label>
                정답(선택지 번호 1~4){" "}
                <input data-testid="question-correct" name="correct" type="number" min={1} max={4} step={1} defaultValue={v?.correct} />
              </label>
            </p>
            <p>
              <label>
                판단 기준(최상급 표현 「가장」「최초」「최고」「제일」「최대」「최소」이 있으면 무엇으로 잰 것인지, 언제 기준인지)
                <br />
                <textarea data-testid="question-criterion" name="criterion" rows={2} cols={80} maxLength={500} defaultValue={v?.criterion} />
              </label>
            </p>
            <p>
              <label>
                근거 문장(위 자료에서 그대로 따온 문장)
                <br />
                <textarea data-testid="question-evidence" name="evidence" rows={2} cols={80} maxLength={1000} defaultValue={v?.evidence} />
              </label>
            </p>
            <p>
              <label>
                근거의 출처(자료를 어디서 가져왔는지){" "}
                <input
                  data-testid="question-evidence-source"
                  name="evidence_source"
                  type="text"
                  size={60}
                  maxLength={500}
                  defaultValue={v?.evidenceSource}
                />
              </label>
            </p>
            <p>
              <button data-testid="question-save" type="submit" name="intent" value="question" disabled={pending}>
                문항 저장
              </button>
            </p>
          </fieldset>
        </form>
      )}

      {state.message && (
        <p data-testid="result" role="status">
          {state.message}
        </p>
      )}

      <h3>초안 {drafts.length}개</h3>
      {drafts.length === 0 ? (
        <p>아직 초안이 없습니다.</p>
      ) : (
        <ul className="question-cards">
          {drafts.map((q) => (
            <li key={q.id}>
              <QuestionCard q={q} />
              {!started && (
                <form action={dispatch}>
                  <input type="hidden" name="contest_id" value={contestId} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <button data-testid="question-approve" type="submit" name="intent" value="approve" disabled={pending}>
                    승인
                  </button>{" "}
                  <button type="submit" name="intent" value="delete" disabled={pending}>
                    삭제
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      <h3>승인한 문항 {approved.length}개</h3>
      <p>승인한 문항이 5개 이상 20개 이하일 때만 응시자가 응시를 시작할 수 있습니다.</p>
      {approved.length > 0 && (
        <ul className="question-cards">
          {approved.map((q) => (
            <li key={q.id}>
              <QuestionCard q={q} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// 카드 안의 문항 내용(본문은 글자로 보임, 공고 2.6.10항)
function QuestionCard({ q }: { q: SetterQuestion }) {
  return (
    <>
      <p>
        <strong>{q.body}</strong>
        {q.origin === "ai" ? " (AI 초안)" : ""}
      </p>
      <ol>
        {q.choices.map((c, i) => (
          <li key={i}>
            {c}
            {q.correct_choice === i + 1 ? " ← 정답" : ""}
          </li>
        ))}
      </ol>
      <p>판단 기준: {q.criterion || "(없음)"}</p>
      <p>근거 문장: {q.evidence || "(없음)"}</p>
      <p>근거의 출처: {q.evidence_source || "(없음)"}</p>
    </>
  );
}
