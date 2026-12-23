/**
 * 한글 음절 분해·조합과, 감정 단어 바꾸기에 필요한 만큼의 활용 규칙.
 * 형태소 분석기 없이 "기본형 + 어미 종류"로 활용형을 만든다.
 */

const BASE = 0xac00;
const LAST = 0xd7a3;

// 종성 인덱스
export const J = {
  NONE: 0,
  N: 4, // ㄴ
  NH: 6, // ㄶ
  L: 8, // ㄹ
  LM: 10, // ㄻ
  LH: 15, // ㅀ
  M: 16, // ㅁ
  B: 17, // ㅂ
  SS: 20, // ㅆ
  H: 27, // ㅎ
} as const;

// 중성 인덱스
const V = {
  A: 0, // ㅏ
  AE: 1, // ㅐ
  YA: 2, // ㅑ
  EO: 4, // ㅓ
  E: 5, // ㅔ
  YEO: 6, // ㅕ
  O: 8, // ㅗ
  WA: 9, // ㅘ
  OE: 11, // ㅚ
  U: 13, // ㅜ
  WEO: 14, // ㅝ
  EU: 18, // ㅡ
  I: 20, // ㅣ
} as const;

export interface Syllable {
  cho: number;
  jung: number;
  jong: number;
}

export function decompose(ch: string): Syllable | null {
  const code = ch.charCodeAt(0);
  if (code < BASE || code > LAST) return null;
  const n = code - BASE;
  return { cho: Math.floor(n / 588), jung: Math.floor((n % 588) / 28), jong: n % 28 };
}

export function compose(s: Syllable): string {
  return String.fromCharCode(BASE + s.cho * 588 + s.jung * 28 + s.jong);
}

function withJong(ch: string, jong: number): string {
  const s = decompose(ch)!;
  return compose({ ...s, jong });
}

function replaceLast(str: string, ch: string): string {
  return str.slice(0, -1) + ch;
}

/** 어미 종류 */
export type FormKey =
  | "da" // -다 (기본형)
  | "nda" // -ㄴ다/-는다 (동사 현재)
  | "neun" // -는 (동사 관형형)
  | "go" // -고
  | "ge" // -게
  | "ji" // -지
  | "deon" // -던
  | "ne" // -네
  | "gi" // -기
  | "eun" // -은/-ㄴ (관형형)
  | "eul" // -을/-ㄹ
  | "eum" // -음/-ㅁ (명사형)
  | "myeon" // -(으)면
  | "ni" // -(으)니
  | "eo" // -아/-어 (뒤에 서, 도, 요 등이 이어짐)
  | "eot" // -았/-었 (과거)
  | "noun"; // 명사 그대로

export const VERB_FORM_KEYS: Exclude<FormKey, "noun">[] = [
  "da", "nda", "neun", "go", "ge", "ji", "deon", "ne", "gi",
  "eun", "eul", "eum", "myeon", "ni", "eo", "eot",
];

const REGULAR_B = new Set(["좁", "넓", "잡", "씹", "업", "입", "뽑", "접", "집", "밟"]);
const REGULAR_H = new Set(["좋", "놓", "낳", "넣", "쌓", "닿", "땋", "찧"]);

type StemKind = "hada" | "vowel" | "l" | "b-irr" | "h-irr" | "consonant";

function stemKind(stem: string): StemKind {
  const last = stem.slice(-1);
  if (last === "하") return "hada";
  const s = decompose(last);
  if (!s) return "consonant";
  if (s.jong === J.NONE) return "vowel";
  if (s.jong === J.L) return "l";
  if (s.jong === J.B && !REGULAR_B.has(last)) return "b-irr";
  if (s.jong === J.H && !REGULAR_H.has(last)) return "h-irr";
  return "consonant";
}

/** 양성 모음(ㅏ, ㅗ 계열)이면 '아', 아니면 '어' */
function isBright(jung: number): boolean {
  return jung === V.A || jung === V.YA || jung === V.O || jung === V.WA;
}

/** -아/-어 활용형 (예: 좋→좋아, 지치→지쳐, 슬프→슬퍼, 그립→그리워, 그렇→그래) */
export function eoForm(stem: string): string {
  const kind = stemKind(stem);
  const last = stem.slice(-1);
  const s = decompose(last);
  if (kind === "hada") return replaceLast(stem, "해");
  if (!s) return stem + "어";

  if (kind === "b-irr") {
    return replaceLast(stem, withJong(last, J.NONE)) + "워";
  }
  if (kind === "h-irr") {
    const jung = s.jung === V.YA ? 3 /* ㅒ */ : V.AE;
    return replaceLast(stem, compose({ cho: s.cho, jung, jong: J.NONE }));
  }
  if (kind === "vowel") {
    switch (s.jung) {
      case V.A:
      case V.EO:
      case V.AE:
      case V.E:
      case V.YEO:
        return stem; // 나→나, 서→서, 설레→설레
      case V.O:
        return replaceLast(stem, compose({ ...s, jung: V.WA }));
      case V.U:
        return replaceLast(stem, compose({ ...s, jung: V.WEO }));
      case V.I:
        return replaceLast(stem, compose({ ...s, jung: V.YEO }));
      case V.OE:
        return replaceLast(stem, compose({ ...s, jung: 10 /* ㅙ */ }));
      case V.EU: {
        // ㅡ 탈락: 앞 음절이 양성이면 ㅏ, 아니면 ㅓ (슬프→슬퍼, 바쁘→바빠)
        // 단, '뜨다'가 붙은 합성어는 늘 ㅓ (달뜨→달떠)
        const prev = stem.length > 1 ? decompose(stem.slice(-2, -1)) : null;
        const jung = prev && isBright(prev.jung) && last !== "뜨" ? V.A : V.EO;
        return replaceLast(stem, compose({ ...s, jung }));
      }
      default:
        return stem + "어";
    }
  }
  // 받침 있는 규칙 어간, ㄹ 어간
  return stem + (isBright(s.jung) ? "아" : "어");
}

/** -(으)ㄴ, -(으)ㄹ, -(으)ㅁ 같은 받침형 어미를 붙인다 */
function attachJong(stem: string, jong: number): string {
  const kind = stemKind(stem);
  const last = stem.slice(-1);
  const s = decompose(last);
  if (!s) return stem;
  if (kind === "hada" || kind === "vowel") return replaceLast(stem, withJong(last, jong));
  if (kind === "l") {
    if (jong === J.M) return replaceLast(stem, withJong(last, J.LM)); // 힘듦
    return replaceLast(stem, withJong(last, jong)); // 힘든, 힘들
  }
  if (kind === "b-irr") {
    return replaceLast(stem, withJong(last, J.NONE)) + compose({ cho: 11, jung: V.U, jong }); // 그리운
  }
  if (kind === "h-irr") return replaceLast(stem, withJong(last, jong)); // 그런, 그럴, 그럼
  // 받침 있는 규칙 어간: 좋은, 좋을, 좋음
  return stem + compose({ cho: 11, jung: V.EU, jong });
}

/** -(으)면, -(으)니 처럼 '으'가 끼는 어미 */
function attachEu(stem: string, tail: string, dropL: boolean): string {
  const kind = stemKind(stem);
  const last = stem.slice(-1);
  if (kind === "hada" || kind === "vowel") return stem + tail;
  if (kind === "l") return (dropL ? replaceLast(stem, withJong(last, J.NONE)) : stem) + tail;
  if (kind === "b-irr") return replaceLast(stem, withJong(last, J.NONE)) + "우" + tail;
  if (kind === "h-irr") return replaceLast(stem, withJong(last, J.NONE)) + tail;
  return stem + "으" + tail;
}

function dropL(stem: string): string {
  return stemKind(stem) === "l" ? replaceLast(stem, withJong(stem.slice(-1), J.NONE)) : stem;
}

export function isVerbPos(pos: string | undefined): boolean {
  return pos === "동사" || pos === "관용구";
}

/**
 * 기본형(…다)을 주어진 어미 종류로 활용한다.
 * pos가 주어지면 품사에 맞게 다듬는다 (형용사는 -는다/-는 대신 -다/-ㄴ).
 */
export function conjugate(dictForm: string, key: FormKey, pos?: string): string {
  const stem = dictForm.endsWith("다") ? dictForm.slice(0, -1) : dictForm;
  if (pos !== undefined) {
    const verb = isVerbPos(pos);
    if (!verb && key === "nda") key = "da";
    if (!verb && key === "neun") key = "eun";
    if (verb && key === "da") key = "nda";
    if (verb && key === "eun") key = "neun";
  }
  switch (key) {
    case "da":
      return stem + "다";
    case "nda": {
      const kind = stemKind(stem);
      if (kind === "hada" || kind === "vowel" || kind === "l") {
        return replaceLast(stem, withJong(stem.slice(-1), J.N)) + "다";
      }
      return stem + "는다";
    }
    case "neun":
      return dropL(stem) + "는";
    case "go":
      return stem + "고";
    case "ge":
      return stem + "게";
    case "ji":
      return stem + "지";
    case "deon":
      return stem + "던";
    case "ne":
      return dropL(stem) + "네";
    case "gi":
      return stem + "기";
    case "eun":
      return attachJong(stem, J.N);
    case "eul":
      return attachJong(stem, J.L);
    case "eum":
      return attachJong(stem, J.M);
    case "myeon":
      return attachEu(stem, "면", false);
    case "ni":
      return attachEu(stem, "니", true);
    case "eo":
      return eoForm(stem);
    case "eot": {
      const eo = eoForm(stem);
      return replaceLast(eo, withJong(eo.slice(-1), J.SS));
    }
    case "noun":
      return attachJong(stem, J.M);
  }
}
