import { describe, expect, it } from "vitest";
import quizJson from "../data/quiz.json";
import { getWord } from "./data";
import { QUIZ_LENGTH, buildQuiz, shortMeaning, tierFor } from "./quiz";

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

describe("어휘력 테스트", () => {
  it("문제 단어는 모두 사전에 있다", () => {
    for (const ids of Object.values(quizJson)) for (const id of ids) expect(getWord(id), id).toBeDefined();
  });

  it.each([1, 2, 3, 42, 2026])("시드 %i: 쉬움 3 · 보통 3 · 어려움 4, 보기 4개 중 정답 하나", (seed) => {
    const qs = buildQuiz(seeded(seed));
    expect(qs).toHaveLength(QUIZ_LENGTH);
    expect(qs.map((q) => q.level)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 3]);
    expect(new Set(qs.map((q) => q.word.id)).size).toBe(QUIZ_LENGTH);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(shortMeaning(q.word));
    }
  });

  it("단계 이름", () => {
    expect(tierFor(10).name).toBe("소복소복 단계");
    expect(tierFor(7).name).toBe("함박눈 단계");
    expect(tierFor(5).name).toBe("싸락눈 단계");
    expect(tierFor(0).name).toBe("첫눈 단계");
  });

  it("보기에는 뜻의 첫 문장만", () => {
    expect(shortMeaning(getWord("gilseop")!)).toBe("길의 가장자리.");
  });
});
