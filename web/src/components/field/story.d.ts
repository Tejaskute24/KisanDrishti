export interface StoryOptions {
  T: typeof import("three") | null;
  url: (name: string) => string;
  onFarmer?: () => void;
  onOrganisation?: () => void;
  onLanguage?: (lang: "mr" | "hi" | "en") => void;
  onHelp?: () => void;
  lang?: "mr" | "hi" | "en";
  realtime?: boolean;
}

export interface StoryInstance {
  ready: Promise<void>;
  seek: (q: number) => void;
  dispose: () => void;
}

export function mountStory(
  root: HTMLElement,
  options: StoryOptions
): StoryInstance;
