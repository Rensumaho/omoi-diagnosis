import type { PersonalityScale } from "./types";
import questionsData from "@/data/personality-questions.json";

export type PersonalityQuestion = {
  key: string;
  statement: string;
  left: string;
  right: string;
};

export const PERSONALITY_QUESTIONS: PersonalityQuestion[] =
  questionsData as PersonalityQuestion[];

export const PERSONALITY_KEYS = PERSONALITY_QUESTIONS.map((q) => q.key);

export const getDefaultPersonalityTraits = (): Record<string, PersonalityScale> =>
  Object.fromEntries(
    PERSONALITY_KEYS.map((k) => [k, 3 as PersonalityScale])
  );
