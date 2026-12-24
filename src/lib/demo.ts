import { eq } from "drizzle-orm";
import { db } from "@/db";
import { publications } from "@/db/schema";
import { listAssets, createPublicationFromDraft, getPublication, DEFAULT_CROP, type DraftPublication } from "@/lib/services";
import type { PublicationView } from "@/lib/types";

export const DEMO_TITLE = "YOUR OWN OPERATING SYSTEM";

const DEMO_BRIEF = `Why small hospitality businesses depend on too many disconnected online services. The importance of controlling business data. What private infrastructure and self-hosted tools can offer. How MerQato approaches practical, independently controlled digital systems.`;

function demoDraft(ids: { cover: number; problem: number; closing: number }): DraftPublication {
  return {
    title: DEMO_TITLE,
    subtitle: "Hardening hospitality data without surveillance SaaS.",
    series: "own-your-infrastructure",
    issueNumber: 1,
    issueDate: "2026",
    meta: {
      socialCaption:
        "A small resort rarely chooses one system. It chooses a booking tool, a messaging app, a spreadsheet and a payments dashboard, and each one seems reasonable on the day it arrives. Together they hold the guest record in five places. Who owns that record? Read the four-page issue.",
      hashtags: "#OwnYourInfrastructure #HospitalityTech #Palawan #DataOwnership #SmallBusiness",
      websiteLink: "https://merqato.digital",
      generatedBy: "demo",
      modelNote: "Sample publication written by MerQato Digital as the reference issue for this studio.",
      placeholdersNeeded: [],
    },
    images: {
      cover: { art: { assetId: ids.cover, crop: { ...DEFAULT_CROP } } },
      problem: { inset: { assetId: ids.problem, crop: { ...DEFAULT_CROP }, caption: "Each tool, added on its own." } },
      outlook: { art: { assetId: ids.closing, crop: { ...DEFAULT_CROP } } },
    },
    pages: [
      {
        role: "cover",
        templateId: "bold-cover",
        accent: "crimson",
        content: {
          kicker: "Own Your Infrastructure · Issue 01",
          headline: "YOUR OWN\nOPERATING\nSYSTEM",
          highlight: "SYSTEM",
          deck: "Hardening hospitality data without surveillance SaaS.",
          supporting: "Your own operating system. You own your own data.",
          body: [],
          visualBrief: "Ink illustration: a server cabinet, a padlock and palm fronds.",
        },
      },
      {
        role: "problem",
        templateId: "two-column",
        accent: "crimson",
        content: {
          kicker: "02 — The problem",
          headline: "EVERY GUEST\nLEAVES A\nTRAIL",
          highlight: "TRAIL",
          deck: "A booking starts on one site, a message moves to another app, and the invoice lives somewhere else. Each handoff copies the guest's data a little further from the business that earned it.",
          body: [
            "A small resort rarely chooses one system. It picks a booking tool because the channel manager asks for it, a messaging app because guests prefer it, a spreadsheet because the kitchen needs one, and a payments dashboard because the bank requires it. Each choice was reasonable on the day it was made.",
            "Put together, the result is a stack of rented software in which the same guest appears in several places, with slightly different versions of their name, dates and preferences. When something changes, someone copies it by hand. When a provider changes its price or its terms, the business has little say.",

          ],
          pullQuote: "If you cannot export your guest history, you do not own it.",
          pullQuoteBy: "MerQato Digital",

          visualBrief: "Ink illustration of tangled connections, drawn in black and grey with one crimson line.",
        },
      },
      {
        role: "work",
        templateId: "technical-diagram",
        accent: "crimson",
        content: {
          kicker: "03 — The approach",
          headline: "ONE RECORD,\nOWNED BY\nTHE BUSINESS",
          highlight: "OWNED",
          deck: "A concept for keeping bookings, guest messages and records on infrastructure the property controls.",
          body: [
            "The starting point is a boundary. Some services will always be rented: payment processors, email delivery, listing sites. The design question is which records sit inside the boundary.",
            "Here, bookings and guest records live in one database on a server the property controls. Outside tools connect through documented interfaces, so a provider can change without losing history.",
          ],
          diagram: {
            boundary: "Owned by the property",
            outside: ["Payment processor", "Listing platforms", "Email delivery"],
            inside: ["Booking and guest records", "Staff notes and tasks", "Invoices and exports", "Reports you can read"],
          },
          figureLabel: "Concept only. Not a deployed system.",
          takeaway: "Rent the services you can replace. Own the record they all depend on.",
          visualBrief: "Concept boundary diagram, or a screenshot of the real system once one exists.",
        },
      },
      {
        role: "outlook",
        templateId: "closing",
        accent: "crimson",
        content: {
          kicker: "04 — The outlook",
          headline: "OWN THE\nRECORD, NOT\nJUST THE LOGIN",
          highlight: "RECORD",
          body: [
            "For a small hospitality business, the question is not whether to use online services. It is which records you could take with you if you left one of them. Start there. List the services you rely on, mark the ones that hold guest history, and ask what happens to that data on the day you cancel.",
          ],
          cta: "Ask for a systems review",
          ctaNote: "Tell us which tools your team uses every day. We will map what you rent and what you could own.",
          visualBrief: "Quiet ink sketch of a working place, with a single crimson detail.",
        },
      },
    ],
  };
}

export async function ensureDemoPublication(): Promise<PublicationView | null> {
  const existing = await db.select({ id: publications.id }).from(publications).where(eq(publications.title, DEMO_TITLE));
  if (existing.length) return getPublication(existing[0].id);

  const library = await listAssets("illustration");
  const idOf = (key: string) => {
    const plate = library.find((a) => a.studioKey === key);
    if (!plate) throw new Error(`Missing studio illustration: ${key}`);
    return plate.id;
  };
  return createPublicationFromDraft(demoDraft({
    cover: idOf("cover-art"), problem: idOf("problem-art"), closing: idOf("closing-art"),
  }), DEMO_BRIEF, "instagram");
}
