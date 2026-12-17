import { emptySplitApi as api } from "../store/emptyApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getContent: build.query<GetContentApiResponse, GetContentApiArg>({
      query: () => ({ url: `/api/content` }),
    }),
    sendContact: build.mutation<SendContactApiResponse, SendContactApiArg>({
      query: (queryArg) => ({
        url: `/api/contact`,
        method: "POST",
        body: queryArg.contactMessage,
      }),
    }),
    health: build.query<HealthApiResponse, HealthApiArg>({
      query: () => ({ url: `/api/health` }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as siteApi };
export type GetContentApiResponse =
  /** status 200 Successful Response */ SiteContent;
export type GetContentApiArg = void;
export type SendContactApiResponse =
  /** status 200 Successful Response */ ContactReceipt;
export type SendContactApiArg = {
  contactMessage: ContactMessage;
};
export type HealthApiResponse = /** status 200 Successful Response */ {
  [key: string]: string;
};
export type HealthApiArg = void;
export type Site = {
  name: string;
  /** Short role line shown above the headline. */
  title: string;
  headline: string;
  /** The one role to sell first, shown above the headline in the recruiter view. */
  role?: string | null;
  /** One or two sentences under the headline in the recruiter view: years, stack, clearance. */
  pitch?: string;
  /** Words in the headline shown in the accent color. */
  headline_highlights?: string[];
  /** Words in the headline shown in the warm light yellow-orange. */
  headline_warm?: string[];
  bio?: string;
  url: string;
  accent?: string;
  accent_on_dark?: string;
  /** Profile banner, path under frontend/public. */
  banner?: string | null;
  /** Profile photo, path under frontend/public. */
  avatar?: string | null;
  /** Path under frontend/public, e.g. /Resume.docx. */
  resume?: string | null;
  /** PDF copy of the resume, path under frontend/public. */
  resume_pdf?: string | null;
};
export type Link = {
  label: string;
  url: string;
};
export type Demo = {
  label: string;
  url: string;
  /** Short note shown next to the label in the menu. */
  hint?: string | null;
};
export type Fact = {
  value: string;
  label: string;
};
export type CaseSection = {
  heading: string;
  /** Paragraphs separated by a blank line. */
  body?: string;
  bullets?: string[];
};
export type CaseStudy = {
  /** One or two sentences under the title. */
  lede: string;
  facts?: Fact[];
  sections: CaseSection[];
  stack?: string[];
};
export type Project = {
  title: string;
  /** Short category tag, e.g. 'React'. */
  kind: string;
  description: string;
  /** Repository or live link; leave out for unreleased work. */
  url?: string | null;
  category?: "design" | "development" | "games";
  link_label?: string;
  /** Playable or live versions; two or more appear as a Try it menu. */
  demos?: Demo[];
  /** Optional write-up, e.g. a blog post about the project. */
  article_url?: string | null;
  /** Path under frontend/public, e.g. /projects/dive-log.png. */
  image?: string | null;
  /** Lowercase, no hyphens; the case study lives at /work/<slug>/. */
  slug?: string | null;
  /** One line for the card; the full description moves to the case study. */
  summary?: string | null;
  case_study?: CaseStudy | null;
  /** When the project last shipped a change (its latest merged PR). Projects that carry a date compete for Featured work: the newest three are featured, newest first. The site build moves it forward to the repo's latest commit (scripts/repo_dates.py). */
  updated?: string | string | null;
  /** Set automatically, never by hand: true for the (up to) three projects with the newest `updated`, shown first as Featured work, newest first. */
  featured?: boolean;
};
export type Position = {
  title: string;
  period: string;
  /** Optional line under the title, e.g. the program or employer. */
  note?: string | null;
  highlights?: string[];
};
export type Role = {
  company: string;
  /** Company logo, path under frontend/public. */
  logo?: string | null;
  /** Who the work was for, used to color the career timeline. */
  sector?: ("defense" | "intelligence" | "commercial") | null;
  /** Display text, e.g. 'Jul 2023 – Jul 2025'. */
  period: string;
  title?: string | null;
  highlights?: string[];
  /** Several titles at one company, newest first. */
  positions?: Position[];
};
export type Stat = {
  /** The figure as shown, e.g. '15+'. */
  value: string;
  label: string;
};
export type SkillTrack = {
  name: string;
  /** Case-sensitive regular expressions tested against each role's titles, notes and highlights. */
  match: string[];
};
export type StoryAct = {
  title: string;
  /** Display text, e.g. '2016 to 2019'. */
  years: string;
  /** First year the camera frames. */
  start: number;
  /** Last year framed; leave out for 'to today'. */
  end?: number | null;
  body: string;
  /** Regular expressions tested against each role's company; matching roles light up. */
  match: string[];
};
export type ToolGroup = {
  group: string;
  items: string[];
};
export type SkillLevel = {
  name: string;
  level: number;
};
export type Article = {
  title: string;
  summary?: string;
  url: string;
  /** Where it was published, e.g. 'Medium'. */
  source?: string;
};
export type LinkedInPost = {
  /** The post text, or your own commentary on a repost. */
  text: string;
  url: string;
  /** Display date, e.g. 'Nov 2026'. */
  date: string;
  /** Optional one-line note, e.g. what the post is reposting. */
  context?: string;
};
export type HowBuilt = {
  heading: string;
  blurb?: string;
  points: string[];
  /** Short silent tour of the site, path under frontend/public. */
  video?: string | null;
  /** Still shown before the tour plays, path under frontend/public. */
  video_poster?: string | null;
  /** What the tour shows, for screen readers and as a caption. */
  video_caption?: string;
};
export type Question = {
  question: string;
  /** Separate paragraphs with a blank line. */
  answer: string;
};
export type ContactSection = {
  heading: string;
  blurb?: string;
  email?: string | null;
  /** Display text, e.g. '504-233-3599'. */
  phone?: string | null;
};
export type SiteContent = {
  site: Site;
  links: Link[];
  projects: Project[];
  experience?: Role[];
  stats?: Stat[];
  skill_tracks?: SkillTrack[];
  story_acts?: StoryAct[];
  tools: ToolGroup[];
  core_skills?: SkillLevel[];
  credentials?: ToolGroup[];
  writing?: Article[];
  linkedin_posts?: LinkedInPost[];
  how_built?: HowBuilt | null;
  questions?: Question[];
  contact: ContactSection;
};
export type ContactReceipt = {
  ok: boolean;
  detail: string;
};
export type ValidationError = {
  loc: (string | number)[];
  msg: string;
  type: string;
  input?: any;
  ctx?: object;
};
export type HttpValidationError = {
  detail?: ValidationError[];
};
export type ContactMessage = {
  name: string;
  email: string;
  message: string;
};
export const { useGetContentQuery, useSendContactMutation, useHealthQuery } =
  injectedRtkApi;
