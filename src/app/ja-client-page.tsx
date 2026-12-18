"use client";

import {
  KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import helpGuide from "../content/help-guide.json";
import {
  APPEARANCE_QUESTIONS,
  getDefaultAppearanceTraits,
} from "../lib/appearance-config";
import { HOBBIES, HOBBIES_BY_CATEGORY } from "../lib/hobbies-config";
import {
  UNKNOWN_HOBBY_LABEL_JA,
  UNKNOWN_HOBBY_TOKEN,
} from "../lib/hobby-options";
import {
  getDefaultPersonalityTraits,
  PERSONALITY_QUESTIONS,
} from "../lib/personality-config";
import type {
  CrushMessage,
  CrushProfile,
  DiagnosisResult,
  PersonalityScale,
  UserProfile,
} from "../lib/types";

const PREFECTURES = [
  "北海道",
  "青森県",
  "岩手県",
  "宮城県",
  "秋田県",
  "山形県",
  "福島県",
  "茨城県",
  "栃木県",
  "群馬県",
  "埼玉県",
  "千葉県",
  "東京都",
  "神奈川県",
  "新潟県",
  "富山県",
  "石川県",
  "福井県",
  "山梨県",
  "長野県",
  "岐阜県",
  "静岡県",
  "愛知県",
  "三重県",
  "滋賀県",
  "京都府",
  "大阪府",
  "兵庫県",
  "奈良県",
  "和歌山県",
  "鳥取県",
  "島根県",
  "岡山県",
  "広島県",
  "山口県",
  "徳島県",
  "香川県",
  "愛媛県",
  "高知県",
  "福岡県",
  "佐賀県",
  "長崎県",
  "熊本県",
  "大分県",
  "宮崎県",
  "鹿児島県",
  "沖縄県",
];

const AGE_RANGES = [
  "10代前半",
  "10代後半",
  "20代前半",
  "20代後半",
  "30代前半",
  "30代後半",
];

const AGE_RANGES_CRUSH = [...AGE_RANGES, "不明"];

const GENDERS = ["男", "女", "その他"];

const MESSAGE_PROMPTS = [
  "好きになった理由",
  "好きになったきっかけ",
  "好きなところ",
  "付き合えたら行きたいところ",
  "してみたいこと",
];
const CRUSH_HOBBY_CHOICES_COUNT = HOBBIES.length + 1;

const MIN_DIAGNOSE_EFFECT_MS = 2000;
const LOW_PROBABILITY_THRESHOLD = 80;
const HELP_DIALOG_ENV = (
  process.env.NEXT_PUBLIC_OMOI_ENV ?? "local"
)
  .trim()
  .toLowerCase();
const HELP_DIALOG_TITLE =
  HELP_DIALOG_ENV === "dev" || HELP_DIALOG_ENV === "local"
    ? `${helpGuide.title}（${HELP_DIALOG_ENV}）`
    : helpGuide.title;

/** カタカナのみか判定（全角・半角・中点・長音含む） */
const isKatakanaOnly = (value: string) =>
  value === "" || /^[\u30A0-\u30FF\uFF66-\uFF9F\u30FB]*$/.test(value);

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

const shuffle = <T,>(items: T[]) =>
  [...items].sort(() => Math.random() - 0.5);



const getPlaceLabels = (places: string[]) =>
  places.map((_, index) => `${index + 1}.`);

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

const hasValidPlaces = (places: string[]) =>
  places.some((place) => !isBlank(place));

const hasInvalidKatakanaPlace = (places: string[]) =>
  places.some((place) => !isBlank(place) && !isKatakanaOnly(place));

const hasUnknownRealName = (
  profile: UserProfile | CrushProfile
): profile is CrushProfile & { isRealNameUnknown: true } =>
  "messages" in profile && profile.isRealNameUnknown === true;

const validateMessages = (messages: CrushMessage[]) => {
  if (messages.some((message) => isBlank(message.text))) {
    return "メッセージ2つとも入力してください。";
  }
  return null;
};

const validateBasicProfile = (
  profile: UserProfile | CrushProfile,
  placeLabel: "良くいく場所" | "出会う場所"
) => {
  if (hasUnknownRealName(profile)) {
    if (isBlank(profile.ambiguousName ?? "")) {
      return "曖昧名前を入力してください。";
    }
    if (!isKatakanaOnly(profile.ambiguousName ?? "")) {
      return "曖昧名前はカタカナのみ入力してください。";
    }
  } else {
    if (isBlank(profile.nameSei)) return "姓を入力してください。";
    if (isBlank(profile.nameMei)) return "名を入力してください。";
    if (!isKatakanaOnly(profile.nameSei)) return "姓はカタカナのみ入力してください。";
    if (!isKatakanaOnly(profile.nameMei)) return "名はカタカナのみ入力してください。";
  }
  if (!hasValidPlaces(profile.places)) return `${placeLabel}を1つ以上入力してください。`;
  if (hasInvalidKatakanaPlace(profile.places)) {
    return `${placeLabel}はカタカナのみ入力してください。`;
  }
  if (!profile.prefecture) return "居住している県を選択してください。";
  if (!profile.ageRange) return "年齢層を選択してください。";
  if (!profile.gender) return "性別を選択してください。";
  return null;
};

const validateHobbyCategory = (profile: UserProfile | CrushProfile) => {
  if (profile.hobbies.length === 0) return "趣味を1つ以上選択してください。";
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
        const message = validateBasicProfile(user, "良くいく場所");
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
        const message = validateBasicProfile(crush, "出会う場所");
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
      const payload: { user: UserProfile; crush: CrushProfile; locale: "ja" } = {
        user,
        crush: { ...crush, messages: messageInputs },
        locale: "ja",
      };

      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error ?? "送信に失敗しました。");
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
      setError("通信に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  const nextValidationError = useMemo(() => {
    if (step === 1) {
      if (userCategoryStep === 1) return validateBasicProfile(user, "良くいく場所");
      if (userCategoryStep === 2) return validateHobbyCategory(user);
      return null;
    }
    if (step === 2) {
      if (crushCategoryStep === 1) return validateBasicProfile(crush, "出会う場所");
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
  const shouldShowLowProbabilityAdvice =
    result !== null && result.mutualProbability < LOW_PROBABILITY_THRESHOLD;

  const appThemeClass =
    step === 2 || step === 3
      ? "theme-crush"
      : step === 4
        ? "theme-result"
        : "theme-soft";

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
          <p className="hobby-category-label">その他</p>
          <div className="hobby-bento">
            <button
              type="button"
              onClick={() => toggleHobby("crush", UNKNOWN_HOBBY_TOKEN)}
              className={`hobby-bento-item ${
                hobbies.includes(UNKNOWN_HOBBY_TOKEN) ? "is-active" : ""
              }`}
            >
              {UNKNOWN_HOBBY_LABEL_JA}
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
                <h1 className="hero-title">両想い診断</h1>
                <p className="hero-subtitle text-pretty">
                  プロフィール入力だけで簡単
                  <br />
                  恋の答え合わせ
                </p>
              </div>
              <p className="hero-subtitle text-pretty">動作確認には架空の名前とプロフィールを使ってください。</p>
              <div className="hero-flow-block">
                <div className="hero-flow-grid">
                  <div className="hero-flow-item">
                    <span>1</span>
                    <p>あなたのプロフィールを入力</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>2</span>
                    <p>好きな人のプロフィールを入力</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>3</span>
                    <p>システムがデータベースから好きな人の情報を確認</p>
                  </div>
                  <div className="hero-flow-item">
                    <span>4</span>
                    <p>好きな人の「好きな人」があなただったら両想い成立！特別なメッセージが読めるかも！</p>
                  </div>
                </div>
                <p className="text-sm text-pretty text-center">
                  この診断は2人とも使うのが前提です。あなたが先に診断した後に相手にもやってもらう、
                  もしくは相手が先に診断した後にあなたも診断してみてください。
                </p>
                <div className="hero-actions">
                  <button type="button" onClick={goNext} className="fill-button hero-cta">
                    診断を開始する
                  </button>
                </div>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="step-panel panel-user form-variant form-variant-cards">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-balance">
                  あなたの
                  {userCategoryStep === 1
                    ? "基本プロフィール"
                    : userCategoryStep === 2
                      ? "趣味"
                      : userCategoryStep === 3
                        ? "性格タイプ"
                        : "容姿タイプ"}
                  を
                  <br />
                  入力してください
                </h2>
                <div className="progress-bar-row">
                  {userCategoryStep > 1 ? (
                    <button type="button" onClick={goBack} className="back-link">
                      ← 前のステップ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => transitionTo(0)}
                      className="back-link"
                    >
                      ← トップへ戻る
                    </button>
                  )}
                  <span className="progress-label">ステップ {userCategoryStep}/4</span>
                </div>
              </div>

              {userCategoryStep === 1 && (
                <div className="form-stack">
                  <div className="profile-card-span profile-group-a flex flex-col gap-2 text-sm">
                    <div className="name-input-row">
                      <label className="flex flex-col gap-1">
                        姓
                        <input
                          className="line-input block w-full"
                          value={user.nameSei ?? ""}
                          onChange={(e) => {
                            updateUser("nameSei", e.target.value);
                            setNameFieldError(null);
                          }}
                          onBlur={() => {
                            const v = user.nameSei ?? "";
                            if (v && !isKatakanaOnly(v)) {
                              setNameFieldError("姓はカタカナのみ入力してください。");
                            }
                          }}
                          placeholder="タナカ（カタカナ）"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        名
                        <input
                          className="line-input block w-full"
                          value={user.nameMei ?? ""}
                          onChange={(e) => {
                            updateUser("nameMei", e.target.value);
                            setNameFieldError(null);
                          }}
                          onBlur={() => {
                            const v = user.nameMei ?? "";
                            if (v && !isKatakanaOnly(v)) {
                              setNameFieldError("名はカタカナのみ入力してください。");
                            }
                          }}
                          placeholder="タロウ（カタカナ）"
                        />
                      </label>
                    </div>
                    {nameFieldError && (
                      <p className="form-error text-xs">{nameFieldError}</p>
                    )}
                  </div>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    居住している県
                    <select
                      className="minimal-select"
                      value={user.prefecture}
                      onChange={(event) =>
                        updateUser("prefecture", event.target.value)
                      }
                    >
                      <option value="">選択してください</option>
                      {PREFECTURES.map((prefecture) => (
                        <option key={prefecture} value={prefecture}>
                          {prefecture}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    年齢層
                    <select
                      className="minimal-select"
                      value={user.ageRange}
                      onChange={(event) => updateUser("ageRange", event.target.value)}
                    >
                      <option value="">選択してください</option>
                      {AGE_RANGES.map((range) => (
                        <option key={range} value={range}>
                          {range}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="profile-card-span profile-group-a flex flex-col gap-2 text-sm">
                    <span>性別</span>
                    <div
                      className="gender-radio-row"
                      role="radiogroup"
                      aria-label="性別"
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
                      <p className="text-sm">良くいく場所</p>
                      <button
                        type="button"
                        className="place-help-trigger"
                        aria-label="良くいく場所の入力説明を表示"
                        aria-expanded={isPlaceHelpOpen}
                        aria-controls="user-place-help-text"
                        onClick={() => setIsPlaceHelpOpen((prev) => !prev)}
                      >
                        ?
                      </button>
                    </div>
                    {isPlaceHelpOpen && (
                      <p id="user-place-help-text" className="place-help-text">
                        あなたが良くいく場所をなるべく正確にカタカナで記述してください。その記述を基に、その場所に属する人の中からあなたの好きな人を特定して診断を行います。例：サッポロシリツホクトウコウトウガッコウ、カブシキガイシャイグザンプルコーポレーション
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
                            const v = place ?? "";
                            if (v && !isKatakanaOnly(v)) {
                              setUserPlaceFieldError("良くいく場所はカタカナのみ入力してください。");
                              return;
                            }
                            setUserPlaceFieldError(null);
                          }}
                          placeholder="サッポロシリツホクトウコウトウガッコウ"
                        />
                        {user.places.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePlace("user", index)}
                            className="text-xs text-[var(--foreground)]"
                          >
                            削除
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
                      + 追加する
                    </button>
                  </div>
                </div>
              )}

              {userCategoryStep === 2 && (
                <div className="hobby-fullscreen">
                  <p className="hobby-fullscreen-label">
                    好きなものをタップ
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
                  次へ ▷
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="step-panel panel-crush form-variant form-variant-cards">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-balance">
                  好きな人の
                  {crushCategoryStep === 1
                    ? "基本プロフィール"
                    : crushCategoryStep === 2
                      ? "趣味"
                      : crushCategoryStep === 3
                        ? "性格タイプ"
                        : "容姿タイプ"}
                  を
                  <br />
                  入力してください
                </h2>
                <div className="progress-bar-row">
                  <button type="button" onClick={goBack} className="back-link">
                    ← 前のステップ
                  </button>
                  <span className="progress-label">ステップ {crushCategoryStep}/4</span>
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
                      本名が不明
                    </button>
                    <div id="crush-name-input-group">
                      {crush.isRealNameUnknown ? (
                        <label className="flex flex-col gap-1">
                          曖昧名前
                          <input
                            className="line-input block w-full"
                            value={crush.ambiguousName ?? ""}
                            onChange={(e) => {
                              updateCrush("ambiguousName", e.target.value);
                              setCrushNameFieldError(null);
                            }}
                            onBlur={() => {
                              const v = crush.ambiguousName ?? "";
                              if (v && !isKatakanaOnly(v)) {
                                setCrushNameFieldError("曖昧名前はカタカナのみ入力してください。");
                              }
                            }}
                            placeholder="ユウクン（カタカナ）"
                          />
                        </label>
                      ) : (
                        <div className="name-input-row">
                          <label className="flex flex-col gap-1">
                            姓
                            <input
                              className="line-input block w-full"
                              value={crush.nameSei ?? ""}
                              onChange={(e) => {
                                updateCrush("nameSei", e.target.value);
                                setCrushNameFieldError(null);
                              }}
                              onBlur={() => {
                                const v = crush.nameSei ?? "";
                                if (v && !isKatakanaOnly(v)) {
                                  setCrushNameFieldError("姓はカタカナのみ入力してください。");
                                }
                              }}
                              placeholder="ヤマダ（カタカナ）"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            名
                            <input
                              className="line-input block w-full"
                              value={crush.nameMei ?? ""}
                              onChange={(e) => {
                                updateCrush("nameMei", e.target.value);
                                setCrushNameFieldError(null);
                              }}
                              onBlur={() => {
                                const v = crush.nameMei ?? "";
                                if (v && !isKatakanaOnly(v)) {
                                  setCrushNameFieldError("名はカタカナのみ入力してください。");
                                }
                              }}
                              placeholder="ハナコ（カタカナ）"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                    {crushNameFieldError && (
                      <p className="form-error text-xs">{crushNameFieldError}</p>
                    )}
                  </div>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    居住している県
                    <select
                      className="minimal-select"
                      value={crush.prefecture}
                      onChange={(event) =>
                        updateCrush("prefecture", event.target.value)
                      }
                    >
                      <option value="">選択してください</option>
                      {PREFECTURES.map((prefecture) => (
                        <option key={prefecture} value={prefecture}>
                          {prefecture}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-group-b flex flex-col gap-2 text-sm">
                    年齢層
                    <select
                      className="minimal-select"
                      value={crush.ageRange}
                      onChange={(event) => updateCrush("ageRange", event.target.value)}
                    >
                      <option value="">選択してください</option>
                      {AGE_RANGES_CRUSH.map((range) => (
                        <option key={range} value={range}>
                          {range}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="profile-card-span profile-group-a flex flex-col gap-2 text-sm">
                    <span>性別</span>
                    <div
                      className="gender-radio-row"
                      role="radiogroup"
                      aria-label="性別"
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
                    <p className="text-sm">出会う場所</p>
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
                            const v = place ?? "";
                            if (v && !isKatakanaOnly(v)) {
                              setCrushPlaceFieldError("出会う場所はカタカナのみ入力してください。");
                              return;
                            }
                            setCrushPlaceFieldError(null);
                          }}
                          placeholder="サッポロシリツホクトウコウトウガッコウ"
                        />
                        {crush.places.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removePlace("crush", index)}
                            className="text-xs text-[var(--foreground)]"
                          >
                            削除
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
                      + 追加する
                    </button>
                  </div>
                </div>
              )}

              {crushCategoryStep === 2 && (
                <div className="hobby-fullscreen">
                  <p className="hobby-fullscreen-label">
                    好きなものをタップ
                    <span className="hobby-count">
                      {crush.hobbies.length}/{CRUSH_HOBBY_CHOICES_COUNT}
                    </span>
                  </p>
                  <p className="text-xs opacity-80">
                    趣味がわからないときは「わからない」を選んでください。
                  </p>
                  {renderHobbyChoices("crush", crush.hobbies)}
                </div>
              )}

              {crushCategoryStep === 3 && (
                <div className="p16-stack">
                  <p className="text-xs opacity-80">
                    不明な時とどちらでもないときは真ん中を選んでください。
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
                    不明な時とどちらでもないときは真ん中を選んでください。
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
                  次へ ▷
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="step-panel panel-crush panel-diagnose" aria-busy={loading}>
              <h2 className="text-xl font-semibold text-balance">好きなところ</h2>
              <div className="progress-bar-row">
                <button type="button" onClick={goBack} className="back-link">
                  ← 前のステップ
                </button>
              </div>
              {loading && (
                <div className="diagnosing-overlay" role="status" aria-live="polite">
                  <div className="diagnosing-card">
                    <p className="font-script diagnosing-script">Diagnosing your spark</p>
                    <p className="diagnosing-title">診断中です...</p>
                    <p className="diagnosing-copy">
                      気になる相手とのマッチングをチェックしています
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
                  {loading ? "診断中..." : "次へ ▷"}
                </button>
              </div>
            </section>
          )}

          {step === 4 && result && (
            <section className="step-panel panel-result">
              <div className="result-header flex flex-col items-center gap-3">
                <h2 className="text-2xl font-semibold text-balance">診断結果</h2>
                <div className="section-line max-w-[120px]" />
              </div>

              <div className="result-stat-card flex flex-col items-center gap-4">
                <p className="text-sm text-pretty">両想いの確率</p>
                <p className="text-4xl font-semibold">{result.mutualProbability}%</p>
                <div className="section-line max-w-[120px]" />
              </div>

              {shouldShowLowProbabilityAdvice && (
                <div className="result-card flex w-full flex-col items-center gap-3">
                  <p className="text-sm text-pretty">アドバイス</p>
                  <div className="section-line max-w-[120px]" />
                  <p className="text-sm text-pretty text-center">
                    まだ相手が診断していないなら、相手にもこの診断をやってもらいましょう。
                  </p>
                </div>
              )}


              <div className="result-card flex w-full flex-col items-center gap-3">
                <p className="text-sm text-pretty">両想い候補</p>
                <div className="section-line max-w-[120px]" />
                {result.mutualCandidates.length > 0 ? (
                  result.mutualCandidates.slice(0, 1).map((candidate) => {
                    return (
                      <div key={candidate.key} className="mt-2 flex flex-col items-center gap-2 text-sm text-center">
                        <p className="text-xl font-semibold">
                          {candidate.prefecture}在住の
                          {candidate.initial}さん
                        </p>
                        <div className="result-message-block">
                          {candidate.messages.map((message, idx) => (
                            <div key={`${candidate.key}-message-${idx}`} className="result-message-item">
                              <p className="result-message-title text-pretty">{message.prompt}</p>
                              <p className="result-message-content text-pretty">
                                {message.text || "（メッセージ未入力）"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-pretty">まだ見つかりませんでした</p>
                )}
              </div>

              <div className="result-card flex w-full flex-col items-center gap-3">
                <p className="text-sm text-pretty">片想い候補</p>
                <div className="section-line max-w-[120px]" />
                <p className="text-sm text-pretty">
                  あなたに片想いしている人が {admirerCount} 人います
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
                  もう一度診断する？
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
