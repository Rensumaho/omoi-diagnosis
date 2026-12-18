import { expect, test, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { getDefaultAppearanceTraits } from "../src/lib/appearance-config";
import { getDefaultPersonalityTraits } from "../src/lib/personality-config";

const startDiagnosis = async (page: Page) => {
  await page.goto("/ja");
  await page.getByRole("button", { name: "診断を開始する" }).click();
};

const nextButton = (page: Page) => page.getByRole("button", { name: "次へ ▷" });

const fillBasicProfile = async (
  page: Page,
  profile: {
    nameSei: string;
    nameMei: string;
    prefecture: string;
    ageRange: string;
    gender: string;
    place: string;
  }
) => {
  await page.getByRole("textbox", { name: "姓" }).fill(profile.nameSei);
  await page.getByRole("textbox", { name: "名" }).fill(profile.nameMei);
  await page.getByRole("combobox", { name: "居住している県" }).selectOption(profile.prefecture);
  await page.getByRole("combobox", { name: "年齢層" }).selectOption(profile.ageRange);
  await page.locator("input.line-input").nth(2).fill(profile.place);
  await page.getByRole("radiogroup", { name: "性別" }).getByText(profile.gender, { exact: true }).click();
};

const fillCrushBasicProfileWithUnknownName = async (
  page: Page,
  profile: {
    ambiguousName: string;
    prefecture: string;
    ageRange: string;
    gender: string;
    place: string;
  }
) => {
  await page.getByRole("button", { name: "本名が不明" }).click();
  await page.getByRole("textbox", { name: "曖昧名前" }).fill(profile.ambiguousName);
  await page.getByRole("combobox", { name: "居住している県" }).selectOption(profile.prefecture);
  await page.getByRole("combobox", { name: "年齢層" }).selectOption(profile.ageRange);
  await page.locator("input.line-input").last().fill(profile.place);
  await page.getByRole("radiogroup", { name: "性別" }).getByText(profile.gender, { exact: true }).click();
};

const selectHobbies = async (page: Page, hobbies: string[]) => {
  for (const hobby of hobbies) {
    await page.getByRole("button", { name: hobby }).click();
  }
};

const continueUserTraitSteps = async (page: Page) => {
  await nextButton(page).click();
  await nextButton(page).click();
};

const continueCrushTraitSteps = async (page: Page) => {
  await nextButton(page).click();
  await nextButton(page).click();
  await nextButton(page).click();
};

const submitDiagnosis = async (
  page: Page,
  {
    user,
    crush,
  }: {
    user?: Partial<{
      nameSei: string;
      nameMei: string;
      prefecture: string;
      ageRange: string;
      gender: string;
      place: string;
      hobbies: string[];
    }>;
    crush?: Partial<{
      nameSei: string;
      nameMei: string;
      isRealNameUnknown: boolean;
      ambiguousName: string;
      prefecture: string;
      ageRange: string;
      gender: string;
      place: string;
      hobbies: string[];
      messageA: string;
      messageB: string;
    }>;
  } = {}
) => {
  await startDiagnosis(page);
  await fillBasicProfile(page, {
    nameSei: "サトウ",
    nameMei: "ハナ",
    prefecture: "東京都",
    ageRange: "20代前半",
    gender: "女",
    place: "シブヤ",
    ...user,
  });
  await nextButton(page).click();
  await selectHobbies(page, user?.hobbies ?? ["映画鑑賞", "音楽鑑賞"]);
  await nextButton(page).click();
  await continueUserTraitSteps(page);

  if (crush?.isRealNameUnknown) {
    await fillCrushBasicProfileWithUnknownName(page, {
      ambiguousName: crush.ambiguousName ?? "ユウクン",
      prefecture: crush.prefecture ?? "東京都",
      ageRange: crush.ageRange ?? "20代前半",
      gender: crush.gender ?? "男",
      place: crush.place ?? "シブヤ",
    });
  } else {
    await fillBasicProfile(page, {
      nameSei: "タナカ",
      nameMei: "ユウ",
      prefecture: "東京都",
      ageRange: "20代前半",
      gender: "男",
      place: "シブヤ",
      ...crush,
    });
  }
  await nextButton(page).click();
  await selectHobbies(page, crush?.hobbies ?? ["映画鑑賞", "音楽鑑賞"]);
  await nextButton(page).click();
  await continueCrushTraitSteps(page);

  await expect(page.locator(".message-area")).toHaveCount(2);
  await page.locator(".message-area").nth(0).fill(crush?.messageA ?? "テストのメッセージ");
  await page.locator(".message-area").nth(1).fill(crush?.messageB ?? "映画館");
  await nextButton(page).click();
  await expect(page.getByRole("heading", { name: "診断結果" })).toBeVisible();
};


const katakana = () => Array.from(randomBytes(8), b => "アイウエオカキクケコサシスセソタ"[b & 15]).join("");
const profiles = () => ({
  a: { nameSei: katakana(), nameMei: "ハナ", prefecture: "東京都", ageRange: "20代前半", gender: "女", place: "シブヤ" },
  b: { nameSei: katakana(), nameMei: "ユウ", prefecture: "東京都", ageRange: "20代前半", gender: "男", place: "シブヤ" },
});
test("the same form shows 0% first and a mutual candidate after reciprocal submissions", async ({ page, browser }) => {
  const { a,b } = profiles();
  await submitDiagnosis(page, { user: a, crush: b });
  await expect(page.locator(".result-stat-card .text-4xl")).toHaveText("0%");
  const other = await browser.newPage();
  try {
    await submitDiagnosis(other, { user: b, crush: { ...a, messageA: "架空のメッセージ" } });
    await expect(other.locator(".result-stat-card .text-4xl")).toHaveText("100%");
    await expect(other.getByText("テストのメッセージ", { exact: true })).toBeVisible();
  } finally { await other.close(); }
});

test("one-sided candidates are separate from mutual candidates", async ({ request }) => {
  const { a,b } = profiles();
  const c = { ...b, nameSei: katakana() };
  const encode = (p: typeof a) => ({
    nameSei: p.nameSei, nameMei: p.nameMei, prefecture: p.prefecture, ageRange: p.ageRange, gender: p.gender,
    places: [p.place], hobbies: ["映画鑑賞", "音楽鑑賞"],
    personalityTraits: getDefaultPersonalityTraits(), appearanceTraits: getDefaultAppearanceTraits(),
  });
  const post = (u: typeof a, v: typeof b) => request.post("/api/diagnose", { data: {
    user: encode(u), crush: { ...encode(v), messages: [{ prompt: "テスト", text: "架空" }] },
  } });
  const first = await post(c,a);
  expect(first.ok(), await first.text()).toBeTruthy();
  const second = await post(a,b);
  expect(second.ok(), await second.text()).toBeTruthy();
  const result = await second.json();
  expect(JSON.stringify(result)).not.toContain(c.nameSei);
  expect(JSON.stringify(result)).not.toContain("シブヤ");
  expect(result).toMatchObject({
    mutualProbability: 0, mutualCandidates: [], admirerCandidates: [expect.objectContaining({ score: 100 })],
  });
});

test("English opens and removed routes stay absent", async ({ page, request }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  for (const url of ["/ja/articles","/en/articles","/ja/omikuji","/commerce-disclosure"]) {
    expect((await request.get(url)).status()).toBe(404);
  }
});
