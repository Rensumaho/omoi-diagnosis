export const PREFECTURES_JA = [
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
] as const;

export const PREFECTURES_EN = [
  "Hokkaido",
  "Aomori",
  "Iwate",
  "Miyagi",
  "Akita",
  "Yamagata",
  "Fukushima",
  "Ibaraki",
  "Tochigi",
  "Gunma",
  "Saitama",
  "Chiba",
  "Tokyo",
  "Kanagawa",
  "Niigata",
  "Toyama",
  "Ishikawa",
  "Fukui",
  "Yamanashi",
  "Nagano",
  "Gifu",
  "Shizuoka",
  "Aichi",
  "Mie",
  "Shiga",
  "Kyoto",
  "Osaka",
  "Hyogo",
  "Nara",
  "Wakayama",
  "Tottori",
  "Shimane",
  "Okayama",
  "Hiroshima",
  "Yamaguchi",
  "Tokushima",
  "Kagawa",
  "Ehime",
  "Kochi",
  "Fukuoka",
  "Saga",
  "Nagasaki",
  "Kumamoto",
  "Oita",
  "Miyazaki",
  "Kagoshima",
  "Okinawa",
] as const;

export const OTHER_REGION_EN = "Other" as const;

export const COUNTRIES_EN = [
  "Japan",
  "United States",
  "Canada",
  "United Kingdom",
  "Australia",
  "New Zealand",
  "Other",
] as const;

const US_STATES_EN = [
  "Alabama",
  "Alaska",
  "Arizona",
  "Arkansas",
  "California",
  "Colorado",
  "Connecticut",
  "Delaware",
  "Florida",
  "Georgia",
  "Hawaii",
  "Idaho",
  "Illinois",
  "Indiana",
  "Iowa",
  "Kansas",
  "Kentucky",
  "Louisiana",
  "Maine",
  "Maryland",
  "Massachusetts",
  "Michigan",
  "Minnesota",
  "Mississippi",
  "Missouri",
  "Montana",
  "Nebraska",
  "Nevada",
  "New Hampshire",
  "New Jersey",
  "New Mexico",
  "New York",
  "North Carolina",
  "North Dakota",
  "Ohio",
  "Oklahoma",
  "Oregon",
  "Pennsylvania",
  "Rhode Island",
  "South Carolina",
  "South Dakota",
  "Tennessee",
  "Texas",
  "Utah",
  "Vermont",
  "Virginia",
  "Washington",
  "West Virginia",
  "Wisconsin",
  "Wyoming",
  "District of Columbia",
] as const;

const CANADA_REGIONS_EN = [
  "Alberta",
  "British Columbia",
  "Manitoba",
  "New Brunswick",
  "Newfoundland and Labrador",
  "Northwest Territories",
  "Nova Scotia",
  "Nunavut",
  "Ontario",
  "Prince Edward Island",
  "Quebec",
  "Saskatchewan",
  "Yukon",
] as const;

const UK_REGIONS_EN = [
  "England",
  "Scotland",
  "Wales",
  "Northern Ireland",
] as const;

const AUSTRALIA_REGIONS_EN = [
  "New South Wales",
  "Victoria",
  "Queensland",
  "Western Australia",
  "South Australia",
  "Tasmania",
  "Australian Capital Territory",
  "Northern Territory",
] as const;

const NEW_ZEALAND_REGIONS_EN = [
  "Auckland",
  "Wellington",
  "Canterbury",
  "Otago",
] as const;

const withOtherRegion = (regions: readonly string[]) => [
  ...regions,
  OTHER_REGION_EN,
];

export const REGION_OPTIONS_EN_BY_COUNTRY: Record<string, readonly string[]> = {
  Japan: withOtherRegion(PREFECTURES_EN),
  "United States": withOtherRegion(US_STATES_EN),
  Canada: withOtherRegion(CANADA_REGIONS_EN),
  "United Kingdom": withOtherRegion(UK_REGIONS_EN),
  Australia: withOtherRegion(AUSTRALIA_REGIONS_EN),
  "New Zealand": withOtherRegion(NEW_ZEALAND_REGIONS_EN),
  Other: [OTHER_REGION_EN],
};

const ENGLISH_LOCATION_SEPARATOR = "/";

const REGION_TO_COUNTRY_EN = Object.entries(REGION_OPTIONS_EN_BY_COUNTRY).reduce<
  Record<string, string>
>((map, [country, regions]) => {
  regions.forEach((region) => {
    if (region !== OTHER_REGION_EN) {
      map[region] = country;
    }
  });
  return map;
}, {});

export type EnglishLocation = {
  country: string;
  region: string;
};

export const parseEnglishLocation = (value: string): EnglishLocation => {
  const raw = value.trim();
  if (!raw) {
    return { country: "", region: "" };
  }

  if (raw.includes(ENGLISH_LOCATION_SEPARATOR)) {
    const [countryPart, ...regionParts] = raw.split(ENGLISH_LOCATION_SEPARATOR);
    return {
      country: countryPart.trim(),
      region: regionParts.join(ENGLISH_LOCATION_SEPARATOR).trim(),
    };
  }

  if (COUNTRIES_EN.includes(raw as (typeof COUNTRIES_EN)[number])) {
    return { country: raw, region: "" };
  }

  const inferredCountry = REGION_TO_COUNTRY_EN[raw];
  if (inferredCountry) {
    return { country: inferredCountry, region: raw };
  }

  return { country: "", region: "" };
};

export const buildEnglishLocation = (country: string, region: string): string => {
  const normalizedCountry = country.trim();
  const normalizedRegion = region.trim();
  if (!normalizedCountry) return "";
  if (!normalizedRegion) return normalizedCountry;
  return `${normalizedCountry}${ENGLISH_LOCATION_SEPARATOR}${normalizedRegion}`;
};

export const normalizeEnglishLocation = (value: string): string => {
  const raw = value.trim();
  if (!raw) return "";

  if (raw.includes(ENGLISH_LOCATION_SEPARATOR)) {
    const parsed = parseEnglishLocation(raw);
    return buildEnglishLocation(parsed.country, parsed.region);
  }

  const inferredCountry = REGION_TO_COUNTRY_EN[raw];
  if (inferredCountry) {
    return buildEnglishLocation(inferredCountry, raw);
  }

  return raw;
};

export const formatEnglishLocationLabel = (value: string): string => {
  const raw = value.trim();
  if (!raw) return "Unknown";

  if (raw.includes(ENGLISH_LOCATION_SEPARATOR)) {
    const parsed = parseEnglishLocation(raw);
    if (parsed.country && parsed.region) {
      return `${parsed.region}, ${parsed.country}`;
    }
    return raw;
  }

  const inferredCountry = REGION_TO_COUNTRY_EN[raw];
  if (inferredCountry) {
    return `${raw}, ${inferredCountry}`;
  }

  return raw;
};

export const AGE_RANGES_JA = [
  "10代前半",
  "10代後半",
  "20代前半",
  "20代後半",
  "30代前半",
  "30代後半",
] as const;

export const AGE_RANGES_EN = [
  "10-14",
  "15-19",
  "20-24",
  "25-29",
  "30-34",
  "35-39",
] as const;

export const GENDERS_JA = ["男", "女", "その他"] as const;
export const GENDERS_EN = ["Male", "Female", "Other"] as const;
