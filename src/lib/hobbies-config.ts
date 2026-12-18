import hobbiesData from "@/data/hobbies.json";

export type HobbyCategory = {
  category: string;
  hobbies: string[];
};

export const HOBBIES_BY_CATEGORY: HobbyCategory[] =
  hobbiesData as HobbyCategory[];

export const HOBBIES: string[] = HOBBIES_BY_CATEGORY.flatMap(
  (cat) => cat.hobbies
);
