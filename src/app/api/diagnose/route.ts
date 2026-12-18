import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { fetchCandidateProfiles, saveProfilePair } from "../../../lib/db";
import { APPEARANCE_KEYS } from "../../../lib/appearance-config";
import { PERSONALITY_KEYS } from "../../../lib/personality-config";
import { parseEnglishLocation } from "@/lib/profile-options";
import {
  buildMutualCandidates,
  findMatches,
} from "../../../lib/scoring";
import { CrushProfile, DiagnosisResult, UserProfile } from "../../../lib/types";

export const runtime = "nodejs";

type DiagnoseRequest = {
  user: UserProfile;
  crush: CrushProfile;
  locale?: "ja" | "en";
};

const isKatakanaOnly = (value: string) =>
  value === "" || /^[\u30A0-\u30FF\uFF66-\uFF9F\u30FB]*$/.test(value);

const isCrushProfile = (
  profile: UserProfile | CrushProfile
): profile is CrushProfile => "messages" in profile;

const normalizeCrushName = (profile: CrushProfile): CrushProfile => {
  return {
    ...profile,
    nameSei: profile.nameSei?.trim() ?? "",
    nameMei: profile.nameMei?.trim() ?? "",
    ambiguousName: profile.ambiguousName?.trim() ?? "",
  };
};

const resolveLocale = (locale: DiagnoseRequest["locale"]) =>
  locale === "en" ? "en" : "ja";

const isValidName = (
  profile: UserProfile | CrushProfile,
  locale: "ja" | "en"
) =>
  isCrushProfile(profile) && profile.isRealNameUnknown
    ? (() => {
        const ambiguousName = profile.ambiguousName?.trim() ?? "";
        if (!ambiguousName) return false;
        return locale === "ja" ? isKatakanaOnly(ambiguousName) : true;
      })()
    : locale === "en"
      ? Boolean(profile.nameMei?.trim())
      : Boolean(profile.nameSei?.trim()) && Boolean(profile.nameMei?.trim());

const isValidProfile = (
  profile: UserProfile | CrushProfile,
  locale: "ja" | "en"
) => {
  const hasValidName = isValidName(profile, locale);
  const hasLocation =
    locale === "en"
      ? (() => {
          const location = parseEnglishLocation(profile.prefecture);
          return Boolean(location.country) && Boolean(location.region);
        })()
      : Boolean(profile.prefecture);

  if (
    !hasValidName ||
    !hasLocation ||
    !profile.ageRange ||
    !profile.gender ||
    !profile.hobbies ||
    !profile.personalityTraits ||
    !profile.appearanceTraits ||
    !profile.places ||
    profile.places.length === 0
  ) {
    return false;
  }
  const personalityValid = PERSONALITY_KEYS.every(
    (key) =>
      profile.personalityTraits[key] != null &&
      profile.personalityTraits[key] >= 1 &&
      profile.personalityTraits[key] <= 5
  );
  const appearanceValid = APPEARANCE_KEYS.every(
    (key) =>
      profile.appearanceTraits[key] != null &&
      profile.appearanceTraits[key] >= 1 &&
      profile.appearanceTraits[key] <= 5
  );
  return personalityValid && appearanceValid;
};

const getAlphabetInitial = (value: string, locale: "ja" | "en") => {
  const char = value.trim().normalize("NFKC").slice(0, 1);
  if (!char) return "X";
  const upper = char.toUpperCase();
  if (locale === "en" && /^[A-Z]$/.test(upper)) return upper;
  if ("アイウエオァィゥェォヴ".includes(char)) return "A";
  if ("カキクケコガギグゲゴ".includes(char)) return "K";
  if ("サシスセソザジズゼゾ".includes(char)) return "S";
  if ("タチツテトダヂヅデド".includes(char)) return "T";
  if ("ナニヌネノ".includes(char)) return "N";
  if ("ハヒフヘホバビブベボパピプペポ".includes(char)) return "H";
  if ("マミムメモ".includes(char)) return "M";
  if ("ヤユヨャュョ".includes(char)) return "Y";
  if ("ラリルレロ".includes(char)) return "R";
  if ("ワヲン".includes(char)) return "W";
  return "X";
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as DiagnoseRequest;
    const locale = resolveLocale(body?.locale);

    if (!body?.user || !body?.crush) {
      return NextResponse.json(
        {
          error:
            locale === "en"
              ? "Profile data is missing."
              : "プロフィール情報が不足しています。",
        },
        { status: 400 }
      );
    }

    if (!isValidProfile(body.user, locale) || !isValidProfile(body.crush, locale)) {
      return NextResponse.json(
        {
          error:
            locale === "en"
              ? "Please review your input."
              : "入力内容を確認してください。",
        },
        { status: 400 }
      );
    }

    const pairId = randomUUID();
    const normalizedCrush = normalizeCrushName(body.crush);
    await saveProfilePair(pairId, body.user, normalizedCrush);

    const userProfiles = await fetchCandidateProfiles(
      "user",
      normalizedCrush,
      pairId
    );
    const crushProfiles = await fetchCandidateProfiles(
      "crush",
      body.user,
      pairId
    );

    const crushCandidates = findMatches(normalizedCrush, userProfiles);
    const admirerCandidates = findMatches(body.user, crushProfiles);
    const mutualCandidates = buildMutualCandidates(
      crushCandidates,
      admirerCandidates
    );
    const mutualProbability =
      mutualCandidates.length > 0
        ? mutualCandidates[0].averageScore
        : 0;

    const result: DiagnosisResult = {
      mutualProbability,
      mutualCandidates: mutualCandidates.map(({ key, averageScore, userProfile, crushProfile }, index) => ({
        key,
        averageScore,
        initial: index === 0 ? getAlphabetInitial(userProfile.data.nameSei.trim() || userProfile.data.nameMei.trim(), locale) : "",
        prefecture: index === 0 ? userProfile.data.prefecture : "",
        messages: index === 0 ? (crushProfile.data as CrushProfile).messages.slice(0, 2) : [],
      })),
      admirerCandidates: admirerCandidates.map(({ profile, score }) => ({ profile: { pairId: profile.pairId }, score })),
    };


    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "サーバー側で問題が発生しました。" },
      { status: 500 }
    );
  }
}
