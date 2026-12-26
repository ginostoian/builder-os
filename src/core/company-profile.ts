/** The few optional questions a new company is asked, so we know who uses Builder OS. All may be skipped. */
import { z } from "zod";

export const PROFILE_QUESTIONS = {
  trade: {
    label: "What do you mainly do?",
    options: {
      general: "General building",
      extensions: "Extensions and lofts",
      kitchens_bathrooms: "Kitchens and bathrooms",
      design_build: "Design and build",
      new_build: "New builds",
      specialist: "One trade (electrics, plumbing, roofing…)",
      maintenance: "Maintenance and small works",
      other: "Something else",
    },
  },
  size: { label: "How many of you are there?", options: { solo: "Just me", "2_5": "2 to 5", "6_15": "6 to 15", "16_50": "16 to 50", over_50: "More than 50" } },
  before: { label: "What did you use before?", options: { paper: "Pen and paper", spreadsheets: "Word or Excel", accounting: "Xero, QuickBooks or Sage", other_software: "Other building software", nothing: "Nothing, we're new" } },
  heard: {
    label: "How did you hear about us?",
    options: { google: "Google or another search", ai: "ChatGPT or another AI", social: "Social media", friend: "Someone I know", article: "An article or video", advert: "An advert", trade_body: "A trade body or merchant", other: "Somewhere else" },
  },
} as const;
export type ProfileQuestion = keyof typeof PROFILE_QUESTIONS;
export const PROFILE_KEYS = Object.keys(PROFILE_QUESTIONS) as ProfileQuestion[];
export type CompanyProfile = Partial<Record<ProfileQuestion, string>>;

const pick = (q: ProfileQuestion) => z.enum(Object.keys(PROFILE_QUESTIONS[q].options) as [string, ...string[]]).optional();
/** No answers at all means "skipped": we don't ask again. */
export const companyProfile = z.strictObject({ trade: pick("trade"), size: pick("size"), before: pick("before"), heard: pick("heard") });

export const profileLabel = (q: ProfileQuestion, value: string | null | undefined): string | null => (value ? ((PROFILE_QUESTIONS[q].options as Record<string, string>)[value] ?? value) : null);
