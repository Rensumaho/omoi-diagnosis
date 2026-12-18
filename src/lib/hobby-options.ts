export const UNKNOWN_HOBBY_TOKEN = "__HOBBY_UNKNOWN__";

export const UNKNOWN_HOBBY_LABEL_JA = "わからない";

export const UNKNOWN_HOBBY_LABEL_EN = "Not sure";

export const hasUnknownHobby = (hobbies: string[]) =>
  hobbies.includes(UNKNOWN_HOBBY_TOKEN);
