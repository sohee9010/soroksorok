import { describe, expect, it } from "vitest";
import { conjugate } from "./hangul";
import { applyReplacement, findVagueMatches, findWordOccurrences, containsWord } from "./matcher";
import { VAGUE_EXPRESSIONS, WORDS, getWord } from "./data";
import { wordForDate, promptForDate } from "./today-word";

const word = (id: string) => {
  const w = getWord(id);
  if (!w) throw new Error(`no word ${id}`);
  return w;
};

describe("conjugate: 활용형 만들기", () => {
  it.each([
    ["서운하다", "eot", "서운했"],
    ["서운하다", "eo", "서운해"],
    ["서운하다", "eun", "서운한"],
    ["좋다", "eo", "좋아"],
    ["좋다", "eot", "좋았"],
    ["좋다", "eun", "좋은"],
    ["슬프다", "eo", "슬퍼"],
    ["슬프다", "eun", "슬픈"],
    ["힘들다", "eun", "힘든"],
    ["힘들다", "eum", "힘듦"],
    ["힘들다", "ne", "힘드네"],
    ["그립다", "eo", "그리워"],
    ["그립다", "eot", "그리웠"],
    ["그립다", "eun", "그리운"],
    ["그립다", "eum", "그리움"],
    ["지치다", "eot", "지쳤"],
    ["들뜨다", "eo", "들떠"],
    ["설레다", "eot", "설렜"],
    ["걱정되다", "eo", "걱정돼"],
    ["걱정되다", "eot", "걱정됐"],
    ["그냥 그렇다", "eo", "그냥 그래"],
    ["그냥 그렇다", "eun", "그냥 그런"],
    ["짜증 나다", "eot", "짜증 났"],
    ["짜증 나다", "nda", "짜증 난다"],
    ["열받다", "eot", "열받았"],
    ["보고 싶다", "eot", "보고 싶었"],
    ["언짢다", "eot", "언짢았"],
    ["괜찮다", "eo", "괜찮아"],
    ["성가시다", "eot", "성가셨"],
    ["눈에 밟히다", "eot", "눈에 밟혔"],
    ["기쁘다", "eo", "기뻐"],
  ] as const)("%s + %s → %s", (dict, key, expected) => {
    expect(conjugate(dict, key)).toBe(expected);
  });

  it("형용사 대상은 -는다/-는 대신 기본형·-ㄴ을 쓴다", () => {
    expect(conjugate("서운하다", "nda", "형용사")).toBe("서운하다");
    expect(conjugate("서운하다", "neun", "형용사")).toBe("서운한");
  });

  it("동사 대상은 현재형으로 맞춘다", () => {
    expect(conjugate("들뜨다", "da", "동사")).toBe("들뜬다");
    expect(conjugate("들뜨다", "eun", "동사")).toBe("들뜨는");
  });
});

describe("findVagueMatches: 뭉뚱그린 표현 찾기", () => {
  const find = (text: string) =>
    findVagueMatches(text, VAGUE_EXPRESSIONS).map((m) => [m.text, m.expressionId]);

  it.each([
    ["오늘 정말 짜증 났다.", [["짜증 났", "jjajeung"]]],
    ["짜증나서 문을 닫았다.", [["짜증나", "jjajeung"]]],
    ["괜히 짜증이 났다.", [["짜증이 났", "jjajeung"]]],
    ["짜증을 냈다.", [["짜증", "jjajeung"]]],
    ["기분이 좋았다.", [["좋았", "jota"]]],
    ["좋은 하루였다.", [["좋은", "jota"]]],
    ["너무 슬퍼서 울었다.", [["슬퍼", "seulpeuda"]]],
    ["오늘은 힘들었다.", [["힘들었", "himdeulda"]]],
    ["힘든 하루.", [["힘든", "himdeulda"]]],
    ["엄마가 보고 싶었다.", [["보고 싶었", "bogosipda"]]],
    ["시험이 걱정됐다.", [["걱정됐", "geokjeong"]]],
    ["내일이 설렌다.", [["설렌다", "seolleda"]]],
    ["그냥 그랬다.", [["그냥 그랬", "geunyang"]]],
    ["열받아서 잠이 안 왔다.", [["열받아", "hwanada"]]],
    ["외로웠다.", [["외로웠", "oeropda"]]],
  ] as const)("%s", (text, expected) => {
    expect(find(text)).toEqual(expected);
  });

  it("좋아하다는 '좋다'로 보지 않는다", () => {
    expect(find("나는 고양이를 좋아한다.")).toEqual([]);
  });

  it("불편하다는 '편하다'로 보지 않는다", () => {
    expect(find("의자가 불편했다.")).toEqual([]);
  });

  it("한 문장에서 여러 표현을 찾는다", () => {
    expect(find("좋았는데 조금 슬펐다.")).toEqual([
      ["좋았", "jota"],
      ["슬펐", "seulpeuda"],
    ]);
  });
});

describe("applyReplacement: 어간만 바꾸고 어미는 남기기", () => {
  const replace = (text: string, wordId: string) => {
    const [m] = findVagueMatches(text, VAGUE_EXPRESSIONS);
    return applyReplacement(text, m, word(wordId)).text;
  };

  it.each([
    ["오늘 정말 짜증 났다.", "yasokhada", "오늘 정말 야속했다."],
    ["짜증 나서 문을 닫았다.", "gokkapda", "고까워서 문을 닫았다."],
    ["기분이 좋았다.", "gikkeopda", "기분이 기꺼웠다."],
    ["좋은 하루였다.", "heunyeonhada", "흔연한 하루였다."],
    ["너무 슬퍼서 울었다.", "cheoyeonhada", "너무 처연해서 울었다."],
    ["오늘은 힘들었다.", "nogonhada", "오늘은 노곤했다."],
    ["오늘은 힘들었다.", "neureunhada", "오늘은 느른했다."],
    ["엄마가 보고 싶었다.", "samuchida", "엄마가 사무쳤다."],
    ["엄마가 보고 싶다.", "samsamhada", "엄마가 삼삼하다."],
    ["그냥 그랬다.", "sideulhada", "시들했다."],
    ["외로웠다.", "jeokjeokhada", "적적했다."],
    ["너무 슬퍼서 울었다.", "aedalpeuda", "너무 애달파서 울었다."],
    ["그냥 그랬다.", "simdeureonghada", "심드렁했다."],
    ["짜증을 냈다.", "yasokhada", "야속함을 냈다."],
  ] as const)("%s + %s → %s", (text, wordId, expected) => {
    expect(replace(text, wordId)).toBe(expected);
  });

  it("넣은 단어의 범위를 돌려준다", () => {
    const text = "오늘 정말 짜증 났다.";
    const [m] = findVagueMatches(text, VAGUE_EXPRESSIONS);
    const r = applyReplacement(text, m, word("yasokhada"));
    expect(r.text.slice(r.start, r.end)).toBe("야속했");
  });
});

describe("findWordOccurrences: 오늘의 단어 활용형 찾기", () => {
  it.each([
    ["yasokhada", "조금 야속했다."],
    ["yasokhada", "야속해서 말을 안 했다."],
    ["aedalpeuda", "그 노래가 애달파."],
    ["noyeopda", "노여운 얼굴."],
    ["seongmareuda", "괜히 성말라서 미안했다."],
    ["samuchida", "그리움이 사무쳐서 울었다."],
    ["daltteuda", "마음이 달떴다."],
    ["hangatjida", "한갓진 오후."],
  ])("%s 를 '%s'에서 찾는다", (id, text) => {
    expect(containsWord(text, word(id))).toBe(true);
  });

  it("삼삼오오는 삼삼하다로 세지 않는다", () => {
    expect(containsWord("삼삼오오 모였다.", word("samsamhada"))).toBe(false);
    expect(containsWord("눈에 삼삼했다.", word("samsamhada"))).toBe(true);
  });

  it("범위를 돌려준다", () => {
    expect(findWordOccurrences("나는 야속했다", word("yasokhada"))).toEqual([[3, 5]]);
  });
});

describe("데이터 점검", () => {
  it("감정 단어 60개 이상, 뭉뚱그린 표현 20~30개", () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(60);
    expect(VAGUE_EXPRESSIONS.length).toBeGreaterThanOrEqual(20);
    expect(VAGUE_EXPRESSIONS.length).toBeLessThanOrEqual(30);
  });

  it("id가 겹치지 않는다", () => {
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
    expect(new Set(VAGUE_EXPRESSIONS.map((v) => v.id)).size).toBe(VAGUE_EXPRESSIONS.length);
  });

  it("대체 단어 후보는 2~4개이고 모두 사전에 있다", () => {
    for (const v of VAGUE_EXPRESSIONS) {
      expect(v.suggestions.length, v.id).toBeGreaterThanOrEqual(2);
      expect(v.suggestions.length, v.id).toBeLessThanOrEqual(4);
      for (const id of v.suggestions) expect(getWord(id), `${v.id} → ${id}`).toBeDefined();
    }
  });

  it("각 단어의 기본형·과거형·연결형을 stems로 찾을 수 있다", () => {
    for (const w of WORDS.filter((x) => ["형용사", "동사", "관용구"].includes(x.pos))) {
      for (const key of ["da", "eot", "eo", "eun"] as const) {
        const form = conjugate(w.word, key, w.pos);
        expect(containsWord(form, w), `${w.word} → ${form}`).toBe(true);
      }
    }
  });

  it("예문에 그 단어가 들어 있다", () => {
    for (const w of WORDS) expect(containsWord(w.example, w), w.word).toBe(true);
  });

  it("대체 단어 자체는 뭉뚱그린 표현으로 잡히지 않는다", () => {
    for (const w of WORDS) {
      const matches = findVagueMatches(w.word, VAGUE_EXPRESSIONS);
      expect(matches, w.word).toEqual([]);
    }
  });
});

describe("사전 정리", () => {
  it("누구나 아는 쉬운 단어는 사전에 없다", () => {
    const words = new Set(WORDS.map((w) => w.word));
    for (const w of [
      "두렵다", "막막하다", "뿌듯하다", "그립다", "서운하다", "지치다", "신나다", "짝사랑",
      "간질간질하다", "덤덤하다", "흐뭇하다", "먹먹하다", "언짢다", "심란하다", "아련하다", "아늑하다",
    ]) {
      expect(words.has(w), w).toBe(false);
    }
  });

  it("바꾸기 후보는 활용할 수 있는 형용사·동사만", () => {
    for (const v of VAGUE_EXPRESSIONS) {
      for (const id of v.suggestions) expect(["형용사", "동사", "관용구"], `${v.id} → ${id}`).toContain(getWord(id)!.pos);
    }
  });
});

describe("사랑·풍경·일상 낱말", () => {
  it("사랑 분류가 있고, 모든 낱말에 분류가 있다", () => {
    const love = WORDS.filter((w) => w.emotion === "love").map((w) => w.word);
    for (const w of ["익애", "시나브로", "연모", "설렘"]) expect(love).toContain(w);
    for (const w of WORDS) expect(w.emotion, w.word).toBeDefined();
    const scene = WORDS.filter((w) => w.emotion === "scene").map((w) => w.word);
    for (const w of ["윤슬", "숫눈", "는개"]) expect(scene).toContain(w);
  });

  it("낱말은 100개 이상", () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(100);
  });

  it("명사·부사 단어도 일기에서 찾는다", () => {
    expect(containsWord("첫 만남의 설렘이 남았다.", word("seollem"))).toBe(true);
    expect(containsWord("시나브로 가까워졌다.", word("sinabro"))).toBe(true);
    expect(containsWord("입이 구뻐서 라면을 먹었다.", word("gubbeuda"))).toBe(true);
  });

  it("명사 '설렘'은 뭉뚱그린 표현으로 밑줄을 긋지 않지만 '설렜다'는 긋는다", () => {
    expect(findVagueMatches("설렘이 가득했다.", VAGUE_EXPRESSIONS)).toEqual([]);
    expect(findVagueMatches("너무 설렜다.", VAGUE_EXPRESSIONS).map((m) => m.text)).toEqual(["설렜"]);
  });

  it("'무료하다'는 '무료(공짜)'와 헷갈리지 않는다", () => {
    expect(containsWord("입장료가 무료였다.", word("muryohada"))).toBe(false);
    expect(containsWord("오후가 무료했다.", word("muryohada"))).toBe(true);
  });
});

describe("오늘의 단어", () => {
  it("같은 날짜에는 항상 같은 단어와 글감", () => {
    expect(wordForDate("2026-12-16").id).toBe(wordForDate("2026-12-16").id);
    expect(promptForDate("2026-12-16")).toBe(promptForDate("2026-12-16"));
  });

  it("두 달 동안 같은 단어가 반복되지 않는다", () => {
    const ids = new Set<string>();
    const start = new Date(2026, 11, 16);
    for (let i = 0; i < 60; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      ids.add(wordForDate(key).id);
    }
    expect(ids.size).toBe(60);
  });
});
