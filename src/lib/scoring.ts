import { APPEARANCE_KEYS } from "./appearance-config";
import { hasUnknownHobby, UNKNOWN_HOBBY_TOKEN } from "./hobby-options";
import { PERSONALITY_KEYS } from "./personality-config";
import {
  MatchProfile,
  MutualCandidate,
  ScoredProfile,
  StoredProfile,
} from "./types";

const normalizeText = (value: string) =>
  value.replace(/\s+/g, "").toUpperCase();

type NameSource = {
  nameSei: string;
  nameMei: string;
  isRealNameUnknown?: boolean;
  ambiguousName?: string;
};

const bigrams = (value: string) => {
  const normalized = normalizeText(value);
  const grams: string[] = [];
  for (let i = 0; i < normalized.length - 1; i += 1) {
    grams.push(normalized.slice(i, i + 2));
  }
  return grams;
};

const bigramSimilarity = (a: string, b: string) => {
  const gramsA = bigrams(a);
  const gramsB = bigrams(b);
  if (gramsA.length === 0 || gramsB.length === 0) {
    return 0;
  }
  const setA = new Set(gramsA);
  const setB = new Set(gramsB);
  let overlap = 0;
  setA.forEach((gram) => {
    if (setB.has(gram)) {
      overlap += 1;
    }
  });
  return overlap / Math.max(setA.size, setB.size);
};

const getNameSource = (profile: NameSource) => {
  if (profile.isRealNameUnknown && profile.ambiguousName?.trim()) {
    return profile.ambiguousName.trim();
  }
  return `${profile.nameSei || ""}${profile.nameMei || ""}`.trim();
};

const looseTextMatch = (a: string, b: string) => {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (!left || !right) {
    return false;
  }
  if (left.includes(right) || right.includes(left)) {
    return true;
  }
  return bigramSimilarity(left, right) >= 0.4;
};

const listOverlapScore = (a: string[], b: string[]) => {
  const setA = new Set(a.map((item) => normalizeText(item)));
  const setB = new Set(b.map((item) => normalizeText(item)));
  if (setA.size === 0 && setB.size === 0) {
    return 0;
  }
  let matchCount = 0;
  setA.forEach((item) => {
    if (setB.has(item)) {
      matchCount += 1;
    }
  });
  return matchCount / Math.max(setA.size, setB.size);
};

const stripUnknownHobby = (hobbies: string[]) =>
  hobbies.filter((hobby) => hobby !== UNKNOWN_HOBBY_TOKEN);

const scaleSimilarity = (a: number, b: number, maxDiff = 4) =>
  1 - Math.min(Math.abs(a - b), maxDiff) / maxDiff;

export const MATCH_MIN_SCORE = 35;

export const scoreProfileMatch = (
  target: MatchProfile,
  candidate: MatchProfile
) => {
  const hobbyScore =
    hasUnknownHobby(target.hobbies) || hasUnknownHobby(candidate.hobbies)
      ? null
      : listOverlapScore(
          stripUnknownHobby(target.hobbies),
          stripUnknownHobby(candidate.hobbies)
        );

  const traitScores = PERSONALITY_KEYS.map((key) =>
    scaleSimilarity(
      target.personalityTraits[key] ?? 3,
      candidate.personalityTraits[key] ?? 3
    )
  );
  const personalityAvg =
    traitScores.length > 0
      ? traitScores.reduce((sum, s) => sum + s, 0) / traitScores.length
      : 0;

  const appearanceScores = APPEARANCE_KEYS.map((key) =>
    scaleSimilarity(
      target.appearanceTraits[key] ?? 3,
      candidate.appearanceTraits[key] ?? 3
    )
  );
  const appearanceScore =
    appearanceScores.length > 0
      ? appearanceScores.reduce((sum, s) => sum + s, 0) / appearanceScores.length
      : 0;

  const scoreParts = [personalityAvg, appearanceScore];
  if (hobbyScore !== null) {
    scoreParts.unshift(hobbyScore);
  }

  const total = scoreParts.reduce((sum, score) => sum + score, 0) / scoreParts.length;
  return Math.round(total * 100);
};

export const isBaseMatch = (
  target: MatchProfile,
  candidate: MatchProfile,
  options?: { allowUnknownAge?: boolean }
) => {
  const ageMatch =
    target.ageRange === candidate.ageRange ||
    (options?.allowUnknownAge &&
      (target.ageRange === "不明" || candidate.ageRange === "不明"));

  return (
    target.prefecture === candidate.prefecture &&
    ageMatch &&
    target.gender === candidate.gender &&
    looseTextMatch(getNameSource(target), getNameSource(candidate)) &&
    target.places.some((place) =>
      candidate.places.some((candidatePlace) =>
        looseTextMatch(place, candidatePlace)
      )
    )
  );
};

export const buildProfileKey = (profile: MatchProfile) =>
  [
    normalizeText(getNameSource(profile)),
    normalizeText(profile.prefecture),
    normalizeText(profile.ageRange),
    normalizeText(profile.gender),
  ].join("|");

export const findMatches = (
  target: MatchProfile,
  profiles: StoredProfile[],
  minScore = MATCH_MIN_SCORE
): ScoredProfile[] => {
  return profiles
    .filter((profile) => isBaseMatch(target, profile.data, { allowUnknownAge: true }))
    .map((profile) => ({
      profile,
      score: scoreProfileMatch(target, profile.data),
    }))
    .filter((match) => match.score >= minScore)
    .sort((a, b) => b.score - a.score);
};

export const buildMutualCandidates = (
  crushCandidates: ScoredProfile[],
  admirerCandidates: ScoredProfile[]
): MutualCandidate[] => {
  const admirerMap = new Map<string, ScoredProfile>();
  admirerCandidates.forEach((candidate) => {
    admirerMap.set(candidate.profile.pairId, candidate);
  });

  return crushCandidates
    .map((candidate) => {
      const key = candidate.profile.pairId;
      const admirer = admirerMap.get(candidate.profile.pairId);
      if (!admirer) {
        return null;
      }
      const averageScore = Math.round(
        (candidate.score + admirer.score) / 2
      );
      return {
        key,
        averageScore,
        crushProfile: admirer.profile,
        userProfile: candidate.profile,
      } as MutualCandidate;
    })
    .filter((value): value is MutualCandidate => value !== null)
    .sort((a, b) => b.averageScore - a.averageScore);
};

export const randomProbability = (min = 10, max = 20) =>
  Math.floor(Math.random() * (max - min + 1)) + min;
