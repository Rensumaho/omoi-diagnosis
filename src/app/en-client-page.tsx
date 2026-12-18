"use client";

import {
  KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import helpGuide from "../content/help-guide.en.json";
import appearanceQuestions from "../data/appearance-questions.en.json";
import hobbiesByCategoryData from "../data/hobbies.en.json";
import personalityQuestions from "../data/personality-questions.en.json";
import { getDefaultAppearanceTraits } from "../lib/appearance-config";
import {
  UNKNOWN_HOBBY_LABEL_EN,
  UNKNOWN_HOBBY_TOKEN,
} from "../lib/hobby-options";
import { getDefaultPersonalityTraits } from "../lib/personality-config";
import {
  AGE_RANGES_EN,
  buildEnglishLocation,
  COUNTRIES_EN,
  formatEnglishLocationLabel,
  GENDERS_EN,
  normalizeEnglishLocation,
  OTHER_REGION_EN,
  parseEnglishLocation,
  REGION_OPTIONS_EN_BY_COUNTRY,
} from "../lib/profile-options";
import type {
  CrushMessage,
  CrushProfile,
  DiagnosisResult,
  PersonalityScale,
  UserProfile,
} from "../lib/types";

type LocalizedQuestion = {
  key: string;
  statement: string;
  left: string;
  right: string;
};

type HobbyCategory = {
  category: string;
  hobbies: string[];
};


const PERSONALITY_QUESTIONS = personalityQuestions as LocalizedQuestion[];
const APPEARANCE_QUESTIONS = appearanceQuestions as LocalizedQuestion[];
const HOBBIES_BY_CATEGORY = hobbiesByCategoryData as HobbyCategory[];
const HOBBIES = HOBBIES_BY_CATEGORY.flatMap((category) => category.hobbies);
const CRUSH_HOBBY_CHOICES_COUNT = HOBBIES.length + 1;
const AGE_RANGES = AGE_RANGES_EN;
const AGE_RANGES_CRUSH = [...AGE_RANGES_EN, "Unknown"];
const GENDERS = GENDERS_EN;

const MESSAGE_PROMPTS = [
  "Why did you start liking them?",
  "What made you notice them?",
  "What do you like about them?",
  "Where would you like to go if you dated?",
  "What would you like to do together?",
];

const MIN_DIAGNOSE_EFFECT_MS = 2000;
const HELP_DIALOG_ENV = (process.env.NEXT_PUBLIC_OMOI_ENV ?? "local")
  .trim()
  .toLowerCase();
const HELP_DIALOG_TITLE =
  HELP_DIALOG_ENV === "dev" || HELP_DIALOG_ENV === "local"
    ? `${helpGuide.title} (${HELP_DIALOG_ENV})`
    : helpGuide.title;

const createEmptyProfile = (): UserProfile => ({
  nameSei: "",
  nameMei: "",
  prefecture: "",
  ageRange: "",
  gender: "",
  hobbies: [],
  personalityTraits: getDefaultPersonalityTraits(),
  appearanceTraits: getDefaultAppearanceTraits(),
  places: [""],
});

const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);



const getPlaceLabels = (places: string[]) => places.map((_, index) => `${index + 1}.`);

const SCALE_5: PersonalityScale[] = [1, 2, 3, 4, 5];

const CIRCLE_SIZES = [40, 32, 22, 32, 40];

const CIRCLE_COLORS = [
  "var(--p16-agree-3)",
  "var(--p16-agree-2)",
  "var(--p16-neutral)",
  "var(--p16-disagree-2)",
  "var(--p16-disagree-3)",
];

const isBlank = (value: string) => value.trim().length === 0;

const hasValidPlaces = (places: string[]) => places.some((place) => !isBlank(place));

const normalizeProfileLocation = <T extends { prefecture: string }>(profile: T): T => {
  const normalizedPrefecture = normalizeEnglishLocation(profile.prefecture);
  if (normalizedPrefecture === profile.prefecture) {
    return profile;
  }
  return { ...profile, prefecture: normalizedPrefecture };
};

const hasCompleteLocation = (profile: UserProfile | CrushProfile) => {
  const location = parseEnglishLocation(profile.prefecture);
  return Boolean(location.country) && Boolean(location.region);
};

const getRegionOptions = (country: string) =>
  country
    ? REGION_OPTIONS_EN_BY_COUNTRY[country] ?? [OTHER_REGION_EN]
    : [];

const hasUnknownRealName = (
  profile: UserProfile | CrushProfile
): profile is CrushProfile & { isRealNameUnknown: true } =>
  "messages" in profile && profile.isRealNameUnknown === true;

const validateMessages = (messages: CrushMessage[]) => {
  if (messages.some((message) => isBlank(message.text))) {
    return "Please fill in both messages.";
  }
  return null;
};

const validateBasicProfile = (
  profile: UserProfile | CrushProfile,
  placeLabel: "Frequent places" | "Meeting places"
) => {
  if (hasUnknownRealName(profile)) {
    if (isBlank(profile.ambiguousName ?? "")) {
      return "Enter a nickname or alias.";
    }
  } else if (isBlank(profile.nameMei)) {
    return "Enter full name.";
  }

  if (!hasValidPlaces(profile.places)) return `Add at least one ${placeLabel.toLowerCase()}.`;
  if (!hasCompleteLocation(profile)) return "Select your country and state/province/region.";
  if (!profile.ageRange) return "Select an age range.";
  if (!profile.gender) return "Select a gender.";
  return null;
};

const validateHobbyCategory = (profile: UserProfile | CrushProfile) => {
  if (profile.hobbies.length === 0) return "Select at least one hobby.";
  return null;
};
type P16SelectorProps = {
  statement: string;
  value: PersonalityScale;
  onChange: (value: PersonalityScale) => void;
  leftLabel: string;
  rightLabel: string;
};

const P16Selector = ({
  statement,
  value,
  onChange,
  leftLabel,
  rightLabel,
}: P16SelectorProps) => {
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onChange(Math.min(value + 1, 5) as PersonalityScale);
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onChange(Math.max(value - 1, 1) as PersonalityScale);
    }
  };

  return (
    <div className="p16-question">
      <p className="p16-statement">{statement}</p>
      <div className="p16-row" role="radiogroup" aria-label={statement} onKeyDown={onKeyDown}>
        <span className="p16-pole p16-pole-left">{leftLabel}</span>
        <div className="p16-circles">
          {SCALE_5.map((scale, index) => (
            <button
              key={scale}
              type="button"
              role="radio"
              aria-checked={value === scale}
              aria-label={`${scale} / 5`}
              onClick={() => onChange(scale)}
              className={`p16-circle p16-circle-${index + 1} ${value === scale ? "is-selected" : ""}`}
              style={{
                "--circle-size": `${CIRCLE_SIZES[index]}px`,
                "--circle-color": CIRCLE_COLORS[index],
              } as React.CSSProperties}
            />
          ))}
        </div>
        <span className="p16-pole p16-pole-right">{rightLabel}</span>
      </div>
    </div>
  );
};

export default function Home() {
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [user, setUser] = useState<UserProfile>(() => createEmptyProfile());
  const [crush, setCrush] = useState<CrushProfile>(() => ({
    ...createEmptyProfile(),
    ageRange: "",
    isRealNameUnknown: false,
    ambiguousName: "",
    messages: [],
  }));
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userCategoryStep, setUserCategoryStep] = useState<1 | 2 | 3 | 4>(1);
  const [crushCategoryStep, setCrushCategoryStep] = useState<1 | 2 | 3 | 4>(1);
  const [nameFieldError, setNameFieldError] = useState<string | null>(null);
  const [crushNameFieldError, setCrushNameFieldError] = useState<string | null>(null);
  const [userPlaceFieldError, setUserPlaceFieldError] = useState<string | null>(null);
  const [crushPlaceFieldError, setCrushPlaceFieldError] = useState<string | null>(null);
  const [isPlaceHelpOpen, setIsPlaceHelpOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const selectedPrompts = useMemo(
    () => shuffle(MESSAGE_PROMPTS).slice(0, 2),
    []
  );

  const initialMessages = useMemo<CrushMessage[]>(
    () => selectedPrompts.map((prompt) => ({ prompt, text: "" })),
    [selectedPrompts]
  );

  const [messageInputs, setMessageInputs] =
    useState<CrushMessage[]>(initialMessages);
  const [transitionStage, setTransitionStage] = useState<"idle" | "out" | "in">(
    "idle"
  );
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isHelpOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsHelpOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isHelpOpen]);




  const updateUser = (
    field: keyof UserProfile,
    value: UserProfile[keyof UserProfile]
  ) => {
    setUser((prev) => ({ ...prev, [field]: value }));
  };

  const updateCrush = (
    field: keyof CrushProfile,
    value: CrushProfile[keyof CrushProfile]
  ) => {
    setCrush((prev) => ({ ...prev, [field]: value }));
  };

  const toggleUnknownCrushName = () => {
    setCrushNameFieldError(null);
    setCrush((prev) => {
      const nextUnknown = !prev.isRealNameUnknown;
      return {
        ...prev,
        isRealNameUnknown: nextUnknown,
        nameSei: nextUnknown ? "" : prev.nameSei,
        nameMei: nextUnknown ? "" : prev.nameMei,
        ambiguousName: nextUnknown ? prev.ambiguousName ?? "" : "",
      };
    });
  };

  const updatePersonalityTrait = (
    target: "user" | "crush",
    key: string,
    value: PersonalityScale
  ) => {
    if (target === "user") {
      setUser((prev) => ({
        ...prev,
        personalityTraits: { ...prev.personalityTraits, [key]: value },
      }));
    } else {
      setCrush((prev) => ({
        ...prev,
        personalityTraits: { ...prev.personalityTraits, [key]: value },
      }));
    }
  };

  const updateAppearanceTrait = (
    target: "user" | "crush",
    key: string,
    value: PersonalityScale
  ) => {
    if (target === "user") {
      setUser((prev) => ({
        ...prev,
        appearanceTraits: { ...prev.appearanceTraits, [key]: value },
      }));
    } else {
      setCrush((prev) => ({
        ...prev,
        appearanceTraits: { ...prev.appearanceTraits, [key]: value },
      }));
    }
  };

  const updatePlaces = (
    target: "user" | "crush",
    index: number,
    value: string
  ) => {
    if (target === "user") {
      setUserPlaceFieldError(null);
      setUser((prev) => {
        const places = [...prev.places];
        places[index] = value;
        return { ...prev, places };
      });
      return;
    }
    setCrushPlaceFieldError(null);
    setCrush((prev) => {
      const places = [...prev.places];
      places[index] = value;
      return { ...prev, places };
    });
  };

  const addPlace = (target: "user" | "crush") => {
    if (target === "user") {
      setUser((prev) => ({ ...prev, places: [...prev.places, ""] }));
      return;
    }
    setCrush((prev) => ({ ...prev, places: [...prev.places, ""] }));
  };

  const removePlace = (target: "user" | "crush", index: number) => {
    if (target === "user") {
      setUser((prev) => ({
        ...prev,
        places: prev.places.filter((_, i) => i !== index),
      }));
      return;
    }
    setCrush((prev) => ({
      ...prev,
      places: prev.places.filter((_, i) => i !== index),
    }));
  };

  const toggleHobby = (target: "user" | "crush", hobby: string) => {
    const toggleKnownHobby = (hobbies: string[]) => {
      const withoutUnknown = hobbies.filter((item) => item !== UNKNOWN_HOBBY_TOKEN);
      const exists = withoutUnknown.includes(hobby);
      return exists
        ? withoutUnknown.filter((item) => item !== hobby)
        : [...withoutUnknown, hobby];
    };

    if (target === "user") {
      setUser((prev) => {
        const hobbies = toggleKnownHobby(prev.hobbies);
        return { ...prev, hobbies };
      });
      return;
    }
    setCrush((prev) => {
      const hobbies =
        hobby === UNKNOWN_HOBBY_TOKEN
          ? prev.hobbies.includes(UNKNOWN_HOBBY_TOKEN)
            ? []
            : [UNKNOWN_HOBBY_TOKEN]
          : toggleKnownHobby(prev.hobbies);
      return { ...prev, hobbies };
    });
  };

  const updateMessage = (index: number, value: string) => {
    setMessageInputs((prev) =>
      prev.map((item, i) => (i === index ? { ...item, text: value } : item))
    );
  };

  const clearTransitionTimer = () => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  };

  const transitionTo = (nextStep: 0 | 1 | 2 | 3 | 4) => {
    if (nextStep === step) return;
    clearTransitionTimer();
    setTransitionStage("out");
    transitionTimerRef.current = window.setTimeout(() => {
      setStep(nextStep);
      window.scrollTo({ top: 0, behavior: "instant" });
      setTransitionStage("in");
      transitionTimerRef.current = window.setTimeout(() => {
        setTransitionStage("idle");
        transitionTimerRef.current = null;
      }, 620);
    }, 620);
  };

  const resetDiagnosisState = () => {
    setResult(null);
    setError(null);
    setUser(createEmptyProfile());
    setCrush({
      ...createEmptyProfile(),
      isRealNameUnknown: false,
      ambiguousName: "",
      messages: [],
    });
    setMessageInputs(selectedPrompts.map((prompt) => ({ prompt, text: "" })));
    setUserCategoryStep(1);
    setCrushCategoryStep(1);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
  };


  const goNext = () => {
    setError(null);
    setNameFieldError(null);
    setCrushNameFieldError(null);
    setUserPlaceFieldError(null);
    setCrushPlaceFieldError(null);
    if (step === 0) {
      transitionTo(1);
      return;
    }
    if (step === 1) {
      if (userCategoryStep === 1) {
        const message = validateBasicProfile(user, "Frequent places");
        if (message) {
          setError(message);
          return;
        }
        setUserCategoryStep(2);
        scrollToTop();
        return;
      }
      if (userCategoryStep === 2) {
        const message = validateHobbyCategory(user);
        if (message) {
          setError(message);
          return;
        }
        setUserCategoryStep(3);
        scrollToTop();
        return;
      }
      if (userCategoryStep === 3) {
        setUserCategoryStep(4);
        scrollToTop();
        return;
      }
      setCrushCategoryStep(1);
      transitionTo(2);
      return;
    }
    if (step === 2) {
      if (crushCategoryStep === 1) {
        const message = validateBasicProfile(crush, "Meeting places");
        if (message) {
          setError(message);
          return;
        }
        setCrushCategoryStep(2);
        scrollToTop();
        return;
      }
      if (crushCategoryStep === 2) {
        const message = validateHobbyCategory(crush);
        if (message) {
          setError(message);
          return;
        }
        setCrushCategoryStep(3);
        scrollToTop();
        return;
      }
      if (crushCategoryStep === 3) {
        setCrushCategoryStep(4);
        scrollToTop();
        return;
      }
      transitionTo(3);
      return;
    }
    transitionTo((step === 4 ? 4 : ((step + 1) as 1 | 2 | 3 | 4)));
  };

  const goBack = () => {
    setError(null);
    setNameFieldError(null);
    setCrushNameFieldError(null);
    setUserPlaceFieldError(null);
    setCrushPlaceFieldError(null);
    if (step === 1 && userCategoryStep > 1) {
      setUserCategoryStep((prev) =>
        prev === 1 ? 1 : ((prev - 1) as 1 | 2 | 3)
      );
      scrollToTop();
      return;
    }
    if (step === 2 && crushCategoryStep > 1) {
      setCrushCategoryStep((prev) =>
        prev === 1 ? 1 : ((prev - 1) as 1 | 2 | 3)
      );
      scrollToTop();
      return;
    }
    if (step === 2 && crushCategoryStep === 1) {
      setUserCategoryStep(4);
    }
    transitionTo((step === 0 ? 0 : ((step - 1) as 0 | 1 | 2 | 3)));
  };

  const handleSubmit = async () => {
    const messageError = validateMessages(messageInputs);
    if (messageError) {
      setError(messageError);
      return;
    }
    const startedAt = Date.now();
    setLoading(true);
    setError(null);
    try {
      const normalizedUser = normalizeProfileLocation(user);
      const normalizedCrush = normalizeProfileLocation(crush);
      const payload: { user: UserProfile; crush: CrushProfile; locale: "en" } = {
        user: normalizedUser,
        crush: { ...normalizedCrush, messages: messageInputs },
        locale: "en",
      };

      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error ?? "Failed to submit.");
        setLoading(false);
        return;
      }

      const data = (await response.json()) as DiagnosisResult;
      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_DIAGNOSE_EFFECT_MS) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, MIN_DIAGNOSE_EFFECT_MS - elapsed)
        );
      }
      setResult(data);
      transitionTo(4);
    } catch {
      setError("Network request failed.");
    } finally {
      setLoading(false);
    }
  };

  const nextValidationError = useMemo(() => {
    if (step === 1) {
      if (userCategoryStep === 1) return validateBasicProfile(user, "Frequent places");
      if (userCategoryStep === 2) return validateHobbyCategory(user);
      return null;
    }
    if (step === 2) {
      if (crushCategoryStep === 1) return validateBasicProfile(crush, "Meeting places");
      if (crushCategoryStep === 2) return validateHobbyCategory(crush);
      return null;
    }
    if (step === 3) return validateMessages(messageInputs);
    return null;
  }, [
    step,
    userCategoryStep,
    crushCategoryStep,
    user,
    crush,
    messageInputs,
  ]);

  const admirerCount = useMemo(() => {
    if (!result) return 0;
    const mutualPairIds = new Set(result.mutualCandidates.map((candidate) => candidate.key));
    return result.admirerCandidates.filter(
      (candidate) => !mutualPairIds.has(candidate.profile.pairId)
    ).length;
  }, [result]);

  const appThemeClass =
    step === 2 || step === 3
      ? "theme-crush"
      : step === 4
        ? "theme-result"
        : "theme-soft";
  const userLocation = parseEnglishLocation(user.prefecture);
  const crushLocation = parseEnglishLocation(crush.prefecture);
  const userRegionOptions = getRegionOptions(userLocation.country);
  const crushRegionOptions = getRegionOptions(crushLocation.country);

  const renderHobbyChoices = (target: "user" | "crush", hobbies: string[]) => (
    <div className="hobby-categories">
      {HOBBIES_BY_CATEGORY.map(({ category, hobbies: categoryHobbies }) => (
        <div key={category} className="hobby-category">
          <p className="hobby-category-label">{category}</p>
          <div className="hobby-bento">
            {categoryHobbies.map((hobby) => {
              const active = hobbies.includes(hobby);
              return (
                <button
                  key={`${target}-${hobby}`}
                  type="button"
                  onClick={() => toggleHobby(target, hobby)}
                  className={`hobby-bento-item ${active ? "is-active" : ""}`}
                >
                  {hobby}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {target === "crush" && (
        <div className="hobby-category">
          <p className="hobby-category-label">Other</p>
          <div className="hobby-bento">
            <button
              type="button"
              onClick={() => toggleHobby("crush", UNKNOWN_HOBBY_TOKEN)}
              className={`hobby-bento-item ${
                hobbies.includes(UNKNOWN_HOBBY_TOKEN) ? "is-active" : ""
              }`}
            >
              {UNKNOWN_HOBBY_LABEL_EN}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className={`app-shell ${appThemeClass}`}>
      <div className="pointer-events-none absolute inset-0">
        <span className="orb orb-one" />
        <span className="orb orb-two" />
        <span className="orb orb-three" />
        <span className="orb orb-four" />
        <span className="orb orb-five" />
        <span className="orb orb-six" />
        <span className="orb orb-seven orb-desktop" />
        <span className="orb orb-eight orb-desktop" />
        <span className="orb orb-nine orb-desktop" />
        <span className="orb orb-ten orb-desktop" />
      </div>

      <main className="app-main">
        <button
          type="button"
          className="help-button"
          aria-label={helpGuide.openLabel}
          aria-haspopup="dialog"
          aria-expanded={isHelpOpen}
          onClick={() => setIsHelpOpen(true)}
        >
          ?
        </button>

        {isHelpOpen && (
          <div
            className="help-overlay"
            role="presentation"
            onClick={() => setIsHelpOpen(false)}
          >
            <section
              className="help-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="help-dialog-title"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 id="help-dialog-title" className="help-dialog-title">
                {HELP_DIALOG_TITLE}
              </h2>
              <ol className="help-dialog-list">
                {helpGuide.steps.map((stepText) => (
                  <li key={stepText}>{stepText}</li>
                ))}
              </ol>
              <button
                type="button"
                className="outline-button help-dialog-close"
                aria-label={helpGuide.closeLabel}
                onClick={() => setIsHelpOpen(false)}
              >
                {helpGuide.closeButton}
              </button>
            </section>
          </div>
        )}


        <div className="app-layout">
          <div className="app-content">
        <div
          key={step}
          className={`step-switch ${transitionStage === "out"
              ? "is-blur-out"
              : transitionStage === "in"
                ? "is-blur-in"
                : "is-blur-idle"
            }`}
        >
          {step === 0 && (
            <section className="step-panel hero-stage hero-stage-b">
              <div className="hero-copy">
                <p className="font-script hero-script">From profile to spark</p>
                <h1 className="hero-title">
                  Do We Like
                  <br className="hero-title-break-desktop" />
                  Each Other?
                </h1>
                <p className="hero-subtitle text-pretty">
                  Just fill your profiles
                  <br />
                  and check your match
                </p>
              </div>
              <p className="hero-subtitle text-pretty">Use fictional names and profiles for this demo.</p>
              <div className="hero-flow-block">
                <div className="hero-flow-grid">
                  <div className="hero-flow-item">
                    <span>1</span>
                    <p>Enter your profile</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>2</span>
                    <p>Enter your crush profile</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>3</span>
                    <p>The system checks your crush&apos;s information in the database</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>4</span>
                    <p>
                      If your crush&apos;s &quot;crush&quot; is you, it&apos;s a mutual match! You
                      might unlock a special message!
                    </p>
                  </div>
                </div>
                <p className="text-sm text-pretty text-center">
                  This diagnosis works best when both of you use it. You can run it first and ask
                  them after, or they can go first and you can run it after.
                </p>
                <div className="hero-actions">
                  <button type="button" onClick={goNext} className="fill-button hero-cta">
                    Start Diagnosis
                  </button>
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="step-panel panel-user form-variant form-variant-cards">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-balance">
                  Your
                  {userCategoryStep === 1
                    ? " Basic Profile"
                    : userCategoryStep === 2
                      ? " Hobbies"
                      : userCategoryStep === 3
                        ? " Personality"
                        : " Appearance"}
                  {" "}
                  <br />
                  details
                </h2>
                <div className="progress-bar-row">
                  {userCategoryStep > 1 ? (
                    <button type="button" onClick={goBack} className="back-link">
                      Back
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => transitionTo(0)}
                      className="back-link"
                    >
                      Back to Top
                    </button>
                  )}
                  <span className="progress-label">Step {userCategoryStep}/4</span>
                </div>
              </div>

              {userCategoryStep === 1 && (
                <div className="form-stack">
                  <div className="profile-card-span profile-group-a flex flex-col gap-2 text-sm">
                    <label className="flex flex-col gap-1">
                      Full name
                      <input
                        className="line-input block w-full"
                        value={user.nameMei ?? ""}
                        onChange={(e) => {
                          updateUser("nameMei", e.target.value);
                          updateUser("nameSei", "");
                          setNameFieldError(null);
                        }}
                        placeholder="Taylor Smith"
                      />
                    </label>
                    {nameFieldError && (
                      <p className="form-error text-xs">{nameFieldError}</p>
                    )}
                  </div>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    Country
                    <select
                      className="minimal-select"
                      value={userLocation.country}
                      onChange={(event) => {
                        const country = event.target.value;
                        updateUser(
                          "prefecture",
                          country ? buildEnglishLocation(country, "") : ""
                        );
                      }}
                    >
                      <option value="">Select country</option>
                      {COUNTRIES_EN.map((country) => (
                        <option key={country} value={country}>
                          {country}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    State / Province / Region
                    <select
                      className="minimal-select"
                      value={userLocation.region}
                      onChange={(event) =>
                        updateUser(
                          "prefecture",
                          buildEnglishLocation(userLocation.country, event.target.value)
                        )
                      }
                      disabled={!userLocation.country}
                    >
                      <option value="">
                        {userLocation.country
                          ? "Select state/province/region"
                          : "Select country first"}
                      </option>
                      {userRegionOptions.map((region) => (
                        <option key={`${userLocation.country}-${region}`} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b profile-age-inline flex flex-col gap-2 text-sm">
                    Age range
                    <select
                      className="minimal-select"
                      value={user.ageRange}
                      onChange={(event) => updateUser("ageRange", event.target.value)}
                    >
                      <option value="">Select</option>
                      {AGE_RANGES.map((range) => (
                        <option key={range} value={range}>
                          {range}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="profile-group-a profile-gender-inline flex flex-col gap-2 text-sm">
                    <span>Gender</span>
                    <div
                      className="gender-radio-row"
                      role="radiogroup"
                      aria-label="Gender"
                    >
                      {GENDERS.map((gender) => (
                        <label
                          key={gender}
                          className={`gender-radio-option ${user.gender === gender ? "is-selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="user-gender"
                            value={gender}
                            checked={user.gender === gender}
                            onChange={() => updateUser("gender", gender)}
                            className="sr-only"
                          />
                          {gender}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="profile-card-span profile-group-b flex flex-col gap-3">
                    <div className="place-help-head">
                      <p className="text-sm">Frequent places</p>
                      <button
                        type="button"
                        className="place-help-trigger"
                        aria-label="Show frequent places guidance"
                        aria-expanded={isPlaceHelpOpen}
                        aria-controls="user-place-help-text"
                        onClick={() => setIsPlaceHelpOpen((prev) => !prev)}
                      >
                        ?
                      </button>
                    </div>
                    {isPlaceHelpOpen && (
                      <p id="user-place-help-text" className="place-help-text">
                        Add places you often go as specifically as possible. These places are used to narrow potential matches. Example: Sapporo Hokuto High School, Example Corporation
                      </p>
                    )}
                    {user.places.map((place, index) => (
                      <div key={`user-place-${index}`} className="flex items-center gap-2">
                        <span className="text-sm">{getPlaceLabels(user.places)[index]}</span>
                        <input
                          className="line-input flex-1"
                          value={place}
                          onChange={(event) =>
                            updatePlaces("user", index, event.target.value)
                          }
                          onBlur={() => {
                            setUserPlaceFieldError(null);
                          }}
                          placeholder="Sapporo Hokuto High School"
                        />
                        {user.places.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePlace("user", index)}
                            className="text-xs text-[var(--foreground)]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {userPlaceFieldError && (
                      <p className="form-error text-xs">{userPlaceFieldError}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => addPlace("user")}
                      className="self-start text-sm text-[var(--foreground)]"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              )}

              {userCategoryStep === 2 && (
                <div className="hobby-fullscreen">
                  <p className="hobby-fullscreen-label">
                    Tap hobbies you like
                    <span className="hobby-count">{user.hobbies.length}/{HOBBIES.length}</span>
                  </p>
                  {renderHobbyChoices("user", user.hobbies)}
                </div>
              )}

              {userCategoryStep === 3 && (
                <div className="p16-stack">
                  {PERSONALITY_QUESTIONS.map((q) => (
                    <P16Selector
                      key={`user-${q.key}`}
                      statement={q.statement}
                      value={(user.personalityTraits[q.key] ?? 3) as PersonalityScale}
                      onChange={(v) => updatePersonalityTrait("user", q.key, v)}
                      leftLabel={q.left}
                      rightLabel={q.right}
                    />
                  ))}
                </div>
              )}

              {userCategoryStep === 4 && (
                <div className="p16-stack">
                  {APPEARANCE_QUESTIONS.map((q) => (
                    <P16Selector
                      key={`user-${q.key}`}
                      statement={q.statement}
                      value={(user.appearanceTraits[q.key] ?? 3) as PersonalityScale}
                      onChange={(v) => updateAppearanceTrait("user", q.key, v)}
                      leftLabel={q.left}
                      rightLabel={q.right}
                    />
                  ))}
                </div>
              )}

              {error && <p className="form-error">{error}</p>}

              <div className="step-actions">
                <button
                  type="button"
                  onClick={goNext}
                  className={`outline-button ${nextValidationError ? "is-inactive-look" : ""}`}
                >
                  Next ▷
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="step-panel panel-crush form-variant form-variant-cards">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-balance">
                  Your crush
                  {crushCategoryStep === 1
                    ? " Basic Profile"
                    : crushCategoryStep === 2
                      ? " Hobbies"
                      : crushCategoryStep === 3
                        ? " Personality"
                        : " Appearance"}
                  {" "}
                  <br />
                  details
                </h2>
                <div className="progress-bar-row">
                  <button type="button" onClick={goBack} className="back-link">
                    Back
                  </button>
                  <span className="progress-label">Step {crushCategoryStep}/4</span>
                </div>
              </div>

              {crushCategoryStep === 1 && (
                <div className="form-stack">
                  <div className="profile-card-span profile-group-a flex flex-col gap-2 text-sm">
                    <button
                      type="button"
                      className={`chip w-fit ${crush.isRealNameUnknown ? "chip-active" : ""}`}
                      onClick={toggleUnknownCrushName}
                      aria-pressed={Boolean(crush.isRealNameUnknown)}
                      aria-controls="crush-name-input-group"
                    >
                      Real name unknown
                    </button>
                    <div id="crush-name-input-group">
                      {crush.isRealNameUnknown ? (
                        <label className="flex flex-col gap-1">
                          Nickname / alias
                          <input
                            className="line-input block w-full"
                            value={crush.ambiguousName ?? ""}
                            onChange={(e) => {
                              updateCrush("ambiguousName", e.target.value);
                              setCrushNameFieldError(null);
                            }}
                            placeholder="Yuki"
                          />
                        </label>
                      ) : (
                        <label className="flex flex-col gap-1">
                          Full name
                          <input
                            className="line-input block w-full"
                            value={crush.nameMei ?? ""}
                            onChange={(e) => {
                              updateCrush("nameMei", e.target.value);
                              updateCrush("nameSei", "");
                              setCrushNameFieldError(null);
                            }}
                            placeholder="Jordan Lee"
                          />
                        </label>
                      )}
                    </div>
                    {crushNameFieldError && (
                      <p className="form-error text-xs">{crushNameFieldError}</p>
                    )}
                  </div>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    Country
                    <select
                      className="minimal-select"
                      value={crushLocation.country}
                      onChange={(event) => {
                        const country = event.target.value;
                        updateCrush(
                          "prefecture",
                          country ? buildEnglishLocation(country, "") : ""
                        );
                      }}
                    >
                      <option value="">Select country</option>
                      {COUNTRIES_EN.map((country) => (
                        <option key={country} value={country}>
                          {country}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    State / Province / Region
                    <select
                      className="minimal-select"
                      value={crushLocation.region}
                      onChange={(event) =>
                        updateCrush(
                          "prefecture",
                          buildEnglishLocation(crushLocation.country, event.target.value)
                        )
                      }
                      disabled={!crushLocation.country}
                    >
                      <option value="">
                        {crushLocation.country
                          ? "Select state/province/region"
                          : "Select country first"}
                      </option>
                      {crushRegionOptions.map((region) => (
                        <option key={`${crushLocation.country}-${region}`} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b profile-age-inline flex flex-col gap-2 text-sm">
                    Age range
                    <select
                      className="minimal-select"
                      value={crush.ageRange}
                      onChange={(event) => updateCrush("ageRange", event.target.value)}
                    >
                      <option value="">Select</option>
                      {AGE_RANGES_CRUSH.map((range) => (
                        <option key={range} value={range}>
                          {range}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="profile-group-a profile-gender-inline flex flex-col gap-2 text-sm">
                    <span>Gender</span>
                    <div
                      className="gender-radio-row"
                      role="radiogroup"
                      aria-label="Gender"
                    >
                      {GENDERS.map((gender) => (
                        <label
                          key={gender}
                          className={`gender-radio-option ${crush.gender === gender ? "is-selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="crush-gender"
                            value={gender}
                            checked={crush.gender === gender}
                            onChange={() => updateCrush("gender", gender)}
                            className="sr-only"
                          />
                          {gender}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="profile-card-span profile-group-b flex flex-col gap-3">
                    <p className="text-sm">Meeting places</p>
                    {crush.places.map((place, index) => (
                      <div key={`crush-place-${index}`} className="flex items-center gap-2">
                        <span className="text-sm">{getPlaceLabels(crush.places)[index]}</span>
                        <input
                          className="line-input flex-1"
                          value={place}
                          onChange={(event) =>
                            updatePlaces("crush", index, event.target.value)
                          }
                          onBlur={() => {
                            setCrushPlaceFieldError(null);
                          }}
                          placeholder="Sapporo Station"
                        />
                        {crush.places.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePlace("crush", index)}
                            className="text-xs text-[var(--foreground)]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {crushPlaceFieldError && (
                      <p className="form-error text-xs">{crushPlaceFieldError}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => addPlace("crush")}
                      className="self-start text-sm text-[var(--foreground)]"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              )}

              {crushCategoryStep === 2 && (
                <div className="hobby-fullscreen">
                  <p className="hobby-fullscreen-label">
                    Tap hobbies you like
                    <span className="hobby-count">
                      {crush.hobbies.length}/{CRUSH_HOBBY_CHOICES_COUNT}
                    </span>
                  </p>
                  <p className="text-xs opacity-80">
                    If you do not know their hobbies, choose &quot;Not sure&quot;.
                  </p>
                  {renderHobbyChoices("crush", crush.hobbies)}
                </div>
              )}

              {crushCategoryStep === 3 && (
                <div className="p16-stack">
                  <p className="text-xs opacity-80">
                    If unknown or neutral, choose the middle circle.
                  </p>
                  {PERSONALITY_QUESTIONS.map((q) => (
                    <P16Selector
                      key={`crush-${q.key}`}
                      statement={q.statement}
                      value={(crush.personalityTraits[q.key] ?? 3) as PersonalityScale}
                      onChange={(v) => updatePersonalityTrait("crush", q.key, v)}
                      leftLabel={q.left}
                      rightLabel={q.right}
                    />
                  ))}
                </div>
              )}

              {crushCategoryStep === 4 && (
                <div className="p16-stack">
                  <p className="text-xs opacity-80">
                    If unknown or neutral, choose the middle circle.
                  </p>
                  {APPEARANCE_QUESTIONS.map((q) => (
                    <P16Selector
                      key={`crush-${q.key}`}
                      statement={q.statement}
                      value={(crush.appearanceTraits[q.key] ?? 3) as PersonalityScale}
                      onChange={(v) => updateAppearanceTrait("crush", q.key, v)}
                      leftLabel={q.left}
                      rightLabel={q.right}
                    />
                  ))}
                </div>
              )}

              {error && <p className="form-error">{error}</p>}

              <div className="step-actions">
                <button
                  type="button"
                  onClick={goNext}
                  className={`outline-button ${nextValidationError ? "is-inactive-look" : ""}`}
                >
                  Next ▷
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="step-panel panel-crush panel-diagnose" aria-busy={loading}>
              <h2 className="text-xl font-semibold text-balance">What you like about them</h2>
              <div className="progress-bar-row">
                <button type="button" onClick={goBack} className="back-link">
                  Back
                </button>
              </div>
              {loading && (
                <div className="diagnosing-overlay" role="status" aria-live="polite">
                  <div className="diagnosing-card">
                    <p className="font-script diagnosing-script">Diagnosing your spark</p>
                    <p className="diagnosing-title">Analyzing...</p>
                    <p className="diagnosing-copy">
                      Checking match signals with your crush
                    </p>
                    <div className="diagnosing-dots" aria-hidden="true">
                      <span className="diagnosing-dot" />
                      <span className="diagnosing-dot" />
                      <span className="diagnosing-dot" />
                    </div>
                  </div>
                </div>
              )}
              <div className="form-stack">
                {messageInputs.map((message, index) => (
                  <label key={message.prompt} className="flex flex-col gap-2 text-sm">
                    <span className="message-item-prompt">{message.prompt}</span>
                    <textarea
                      className="message-area"
                      value={message.text}
                      onChange={(event) => updateMessage(index, event.target.value)}
                      aria-label={message.prompt}
                    />
                  </label>
                ))}
              </div>

              {error && <p className="form-error">{error}</p>}

              <div className="step-actions">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading}
                  className={`outline-button ${nextValidationError ? "is-inactive-look" : ""}`}
                >
                  {loading ? "Analyzing..." : "Next ▷"}
                </button>
              </div>
            </section>
          )}

          {step === 4 && result && (
            <section className="step-panel panel-result">
              <div className="result-header flex flex-col items-center gap-3">
                <h2 className="text-2xl font-semibold text-balance">Diagnosis Result</h2>
                <div className="section-line max-w-[120px]" />
              </div>

              <div className="result-stat-card flex flex-col items-center gap-4">
                <p className="text-sm text-pretty">Mutual feelings probability</p>
                <p className="text-4xl font-semibold">{result.mutualProbability}%</p>
                <div className="section-line max-w-[120px]" />
              </div>

              <div className="result-card flex w-full flex-col items-center gap-3">
                <p className="text-sm text-pretty">To make this result more meaningful</p>
                <div className="section-line max-w-[120px]" />
                <p className="text-sm text-pretty text-center">
                  If they have not tried it yet, invite them to run this diagnosis too. Whether you
                  go first or they go first, the result is more meaningful when both of you run it.
                </p>
              </div>


              <div className="result-card flex w-full flex-col items-center gap-3">
                <p className="text-sm text-pretty">Mutual match candidates</p>
                <div className="section-line max-w-[120px]" />
                {result.mutualCandidates.length > 0 ? (
                  result.mutualCandidates.slice(0, 1).map((candidate) => {
                    return (
                      <div key={candidate.key} className="mt-2 flex flex-col items-center gap-2 text-sm text-center">
                        <p className="text-xl font-semibold">
                          {candidate.initial} from{" "}
                          {formatEnglishLocationLabel(candidate.prefecture)}
                        </p>
                        <div className="result-message-block">
                          {candidate.messages.map((message, idx) => (
                            <div key={`${candidate.key}-message-${idx}`} className="result-message-item">
                              <p className="result-message-title text-pretty">{message.prompt}</p>
                              <p className="result-message-content text-pretty">
                                {message.text || "(No message entered)"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-pretty">No candidates found yet</p>
                )}
              </div>

              <div className="result-card flex w-full flex-col items-center gap-3">
                <p className="text-sm text-pretty">One-sided candidates</p>
                <div className="section-line max-w-[120px]" />
                <p className="text-sm text-pretty">
                  {admirerCount} people may like you
                </p>
              </div>


              <div className="step-actions">
                <button
                  type="button"
                  onClick={() => {
                    transitionTo(0);
                    window.setTimeout(() => {
                      resetDiagnosisState();
                    }, 620);
                  }}
                  className="outline-button"
                >
                  Run diagnosis again?
                </button>
              </div>
            </section>
          )}
        </div>
          </div>
        </div>
      </main>
    </div>
  );
}
