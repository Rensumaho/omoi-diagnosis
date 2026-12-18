export type PersonalityScale = 1 | 2 | 3 | 4 | 5;

export type ProfileBase = {
  nameSei: string;
  nameMei: string;
  prefecture: string;
  ageRange: string;
  gender: string;
  hobbies: string[];
  personalityTraits: Record<string, PersonalityScale>;
  appearanceTraits: Record<string, PersonalityScale>;
  places: string[];
};

export type MatchProfile = ProfileBase;

export type UserProfile = MatchProfile;

export type CrushMessage = {
  prompt: string;
  text: string;
};

export type CrushProfile = MatchProfile & {
  isRealNameUnknown?: boolean;
  ambiguousName?: string;
  messages: CrushMessage[];
};

export type StoredCrushProfile = MatchProfile & {
  isRealNameUnknown?: boolean;
  ambiguousName?: string;
  messages: CrushMessage[];
};

export type StoredProfileData = MatchProfile | StoredCrushProfile;

export type StoredProfile = {
  id: string;
  pairId: string;
  kind: "user" | "crush";
  memberId?: string;
  createdAt: string;
  data: StoredProfileData;
};

export type ScoredProfile = {
  profile: StoredProfile;
  score: number;
};

export type MutualCandidate = {
  key: string;
  averageScore: number;
  crushProfile: StoredProfile;
  userProfile: StoredProfile;
};

export type DiagnosisResult = {
  mutualProbability: number;
  mutualCandidates: Array<{ key: string; averageScore: number; initial: string; prefecture: string; messages: CrushMessage[] }>;
  admirerCandidates: Array<{ profile: { pairId: string }; score: number }>;
};
