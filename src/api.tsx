import { l, Lang, Localized } from "@/i18n";

export type ContentItem = {
  slug: string;
  title: string;
  date?: string;
  body?: any;
};

/** A single headline figure, e.g. "125k+ Downloads / week". */
export type ResumeStat = {
  /** The value, e.g. "125k+", "10M", "82.3%". */
  stat: string;
  /** What it measures, e.g. "Downloads / week". */
  label: string;
  /** Optional eyebrow above the value, e.g. "Still", "Peak". */
  title?: string;
  /** Optional context line, e.g. "8 years after deprecating". */
  comment?: string;
  /** Optional source/proof link (npm, GitHub…). */
  url?: string;
};

export type ResumeItem = ContentItem & {
  company: string;
  dateStart: string;
  dateEnd?: string;
  wip?: boolean;
  hashtags: string[];
  image?: string;
  links?: Array<{
    title: string;
    url: string;
  }>;
  url?: string;
  // CV export (`/cv`) - curated fields authored in the markdown frontmatter.
  highlight?: boolean;
  education?: boolean;
  openSource?: boolean;
  /**
   * Not a client engagement (Pékin Express…). Kept in the résumé data, but never
   * listed as professional experience on the CV - a work-history parser would
   * otherwise read it as a job.
   */
  personal?: boolean;
  job_title?: string;
  icon?: string;
  /**
   * Folds several markdown entries into a single CV row. Each mission stays its
   * own file (the timeline needs them separate), but a CV lists the *client*,
   * not the contracts: the row's date span is derived from the whole group, so
   * nothing is hand-maintained.
   */
  group?: string;
  /**
   * The condensed-view pitch of a single entry (CV key row, /resume key
   * card, modal lead) - one paragraph, CV formula. Not "description, but
   * longer": description says what it is, the pitch says what I did.
   */
  pitch?: string;
  /**
   * Same as `pitch`, but written to cover every mission of the group at
   * once. Only meaningful on the `highlight` entry of a `group` - entries
   * without a group use `pitch`. Condensed views read
   * `groupPitch ?? pitch` (see `pitchOf` in profile.tsx).
   */
  groupPitch?: string;
  /**
   * Same as `title`, but covering the whole group ("iOS / Android & web
   * apps…" where the highlight mission's title only names one app). Same
   * rule as `groupPitch`: only on the `highlight` entry of a `group`.
   * Condensed views read `groupTitle ?? title` (see `titleOf`).
   */
  groupTitle?: string;
  /**
   * The working pattern when it is not full time ("4 days/week"). Absent
   * means full time: only the exception is written down, so the CV stays quiet
   * on the common case. Missions that ran side by side must say so next to
   * their dates: two overlapping full-time spans read as a dating error, or
   * worse.
   */
  schedule?: string;
  stats?: ResumeStat[];
};

/**
 * A résumé entry as authored, before a language is picked: the editorial
 * fields may carry `{ en, fr }` maps and the body is split per language by
 * `scripts/generate-content-indexes.mjs`. Everything reaching a component goes
 * through `localizeResumeItem` first, so `ResumeItem` above stays plain
 * strings and no rendering code has to know about translations.
 *
 * Nothing else is translatable on purpose: `company` is a proper noun,
 * `hashtags` are technologies, and dates, slugs and images are not prose.
 */
export type ResumeItemSource = Omit<
  ResumeItem,
  | "title"
  | "groupTitle"
  | "pitch"
  | "groupPitch"
  | "job_title"
  | "schedule"
  | "stats"
  | "links"
  | "body"
> & {
  title: Localized<string>;
  groupTitle?: Localized<string>;
  schedule?: Localized<string>;
  pitch?: Localized<string>;
  groupPitch?: Localized<string>;
  job_title?: Localized<string>;
  stats?: ResumeStatSource[];
  links?: Array<{ title: Localized<string>; url: string }>;
  /** `en` is always present; `fr` only once the entry has been translated. */
  body?: { en: unknown; fr?: unknown };
};

export type ResumeStatSource = Omit<ResumeStat, "stat" | "label" | "title" | "comment"> & {
  stat: Localized<string>;
  label: Localized<string>;
  title?: Localized<string>;
  comment?: Localized<string>;
};

/** Resolves every translatable field of an entry to one language. */
export const localizeResumeItem = (item: ResumeItemSource, lang: Lang): ResumeItem => ({
  ...item,
  title: l(item.title, lang),
  groupTitle: l(item.groupTitle, lang),
  pitch: l(item.pitch, lang),
  groupPitch: l(item.groupPitch, lang),
  job_title: l(item.job_title, lang),
  schedule: l(item.schedule, lang),
  stats: item.stats?.map((stat) => ({
    ...stat,
    stat: l(stat.stat, lang),
    label: l(stat.label, lang),
    title: l(stat.title, lang),
    comment: l(stat.comment, lang),
  })),
  links: item.links?.map((link) => ({ ...link, title: l(link.title, lang) })),
  body: item.body ? l(item.body as Localized<unknown>, lang) : undefined,
});

export type BlogPost = ContentItem & {
  lang?: string;
};

export type Talk = ContentItem & {
  conference?: string;
  lang?: string;
  slides?: string;
  slidesEmbed?: string;
  video?: string;
  videoEmbed?: string;
};

export type ContentType = "blog" | "resume" | "talks";

export type ContentTypeMap = {
  blog: BlogPost;
  resume: ResumeItemSource;
  talks: Talk;
};

function sortByDate<T extends { date?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    return dateB - dateA;
  });
}

async function readJson<T>(urlPath: string): Promise<T> {
  if (typeof window === "undefined") {
    // SSR/prerender: read from filesystem
    const fs = await import("node:fs");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), "public", urlPath);
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  }
  // Client: fetch from static files
  const res = await fetch(urlPath);
  if (!res.ok) throw new Error(`Failed to fetch ${urlPath}: ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchAll<T extends ContentType>(opts: {
  data: T;
}): Promise<ContentTypeMap[T][]> {
  const items = await readJson<ContentTypeMap[T][]>(`/content/${opts.data}.json`);
  return sortByDate(items);
}

export async function fetchOne<T extends ContentType>(opts: {
  data: { filename: string; contentType: T };
}): Promise<ContentTypeMap[T] | null> {
  try {
    const data = await readJson<ContentTypeMap[T]>(
      `/content/${opts.data.contentType}/${opts.data.filename}`,
    );
    const slug = opts.data.contentType + "/" + opts.data.filename.replace(/\.json$/, "");
    return { ...data, slug } as ContentTypeMap[T];
  } catch {
    return null;
  }
}

/**
 * The résumé, resolved for one language - what every loader should use. The
 * language boundary is here: past this point nothing carries `{ en, fr }`.
 */
export async function fetchResume(lang: Lang): Promise<ResumeItem[]> {
  const items = await fetchAll({ data: "resume" });
  return items.map((item) => localizeResumeItem(item, lang));
}

/** One résumé entry, resolved for one language. */
export async function fetchResumeEntry(filename: string, lang: Lang): Promise<ResumeItem | null> {
  const item = await fetchOne({ data: { filename, contentType: "resume" } });
  return item && localizeResumeItem(item, lang);
}

/**
 * An app landing page, as `scripts/fetch-apps.mjs` assembles it at build time
 * from the app's own repository: its store listing, its press kit and its
 * privacy policy. Nothing in here is authored on this site - the page
 * (`src/app/apps.$slug.tsx`) is a template over this shape, and a second app
 * is a second entry in `content/apps.json`.
 */
export type AppPage = {
  slug: string;
  /** The repository every field below was read from, when it is public. */
  repoUrl?: string;
  /** The day the press kit was generated, as the manifest reports it. */
  generated?: string;
  /** The listing locale the copy comes from, e.g. `en-US`. */
  locale: string;
  name: string;
  subtitle: string;
  /** Play's short description - one line, used as the page's lead. */
  short: string;
  /** The store description, split on its blank lines. */
  description: string[];
  keywords: string[];
  /** Where to get it. A store with no link yet is one the page calls "coming soon". */
  stores: { appStore?: string; play?: string; appStoreBeta?: string; playBeta?: string };
  icon: AppImage;
  /** The device the story is illustrated with, for the alt texts: "iPhone". */
  device: string;
  /**
   * The store deck, as data: one screen and one line per step, in the order
   * the deck put them. The page is a block per step, so this is what shapes
   * it - the first step illustrates the hero, the rest follow, and the one
   * without an image is the card the deck closes on.
   */
  story: AppStoryStep[];
  /** The deck's own short claims, e.g. Free / No ads / No account. */
  badges: string[];
  /**
   * The policy. It has a page of its own (`/apps/<slug>/privacy`) because it
   * is a document rather than a section, and the landing page links to it from
   * a `#privacy` block carrying `summary`, its opening paragraph.
   */
  privacy: { title: string; summary?: string; body: any };
};

export type AppImage = {
  src: string;
  width?: number;
  height?: number;
  /** Of the file upstream, so a refetch only rewrites what actually moved. */
  sha?: string;
  bytes?: number;
};

export type AppStoryStep = {
  id: string;
  /** The headline, already split on the newlines the deck composed it with. */
  headline: string[];
  /** The line under it, on a step that shows a screen. */
  sub?: string;
  /** The paragraph the deck has no room for and a web page does. */
  body?: string;
  /** The claim, on the card the deck closes on. */
  line?: string;
  /** Its footnote, same step. */
  note?: string;
  /** Absent on that closing card, which the deck draws rather than captures. */
  image?: AppImage;
};

/** The top of every app's page, which is all `/apps` needs to list them. */
export type AppSummary = Pick<
  AppPage,
  "slug" | "name" | "subtitle" | "short" | "icon" | "stores" | "badges"
> & {
  /** The deck's first step - the screen the app's own hero is built on. */
  lead?: AppStoryStep;
};

/** One app landing page. */
export async function fetchApp(slug: string): Promise<AppPage | null> {
  try {
    return await readJson<AppPage>(`/content/apps/${slug}.json`);
  } catch {
    return null;
  }
}

/** Every app that has a landing page, in the order the registry lists them. */
export async function fetchApps(): Promise<AppSummary[]> {
  try {
    return await readJson<AppSummary[]>("/content/apps/index.json");
  } catch {
    return [];
  }
}
