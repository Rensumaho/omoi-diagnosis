import type { PersonalityScale } from "./types";
import questionsData from "@/data/appearance-questions.json";

export type AppearanceQuestion = {
  key: string;
  statement: string;
  left: string;
  right: string;
};

export const APPEARANCE_QUESTIONS: AppearanceQuestion[] =
  questionsData as AppearanceQuestion[];

export const APPEARANCE_KEYS = APPEARANCE_QUESTIONS.map((q) => q.key);

export const getDefaultAppearanceTraits = (): Record<string, PersonalityScale> =>
  Object.fromEntries(
    APPEARANCE_KEYS.map((k) => [k, 3 as PersonalityScale])
  );
