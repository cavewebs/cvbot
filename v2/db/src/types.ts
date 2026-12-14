import { z } from "zod";

export const Profile = z.object({
  contact: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string().optional(),
    location: z.string().optional(),
  }),
  summary: z.string().default(""),
  experience: z
    .array(
      z.object({
        employer: z.string(),
        title: z.string(),
        location: z.string().optional(),
        start: z.string(),
        end: z.string().optional(), // absent = current role
        bullets: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string(),
        qualification: z.string(),
        start: z.string().optional(),
        end: z.string().optional(),
      }),
    )
    .default([]),
  skills: z.array(z.string()).default([]),
  links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  certifications: z.array(z.string()).default([]),
});
export type Profile = z.infer<typeof Profile>;

export const StandingAnswers = z.object({
  workAuthorization: z.string().optional(),
  needsSponsorship: z.boolean().optional(),
  noticePeriod: z.string().optional(),
  salaryExpectation: z.string().optional(),
  willingToRelocate: z.boolean().optional(),
  pronouns: z.string().optional(),
  demographics: z
    .object({
      gender: z.string().optional(),
      race: z.string().optional(),
      veteran: z.string().optional(),
      disability: z.string().optional(),
      sexualOrientation: z.string().optional(),
    })
    .optional(),
  other: z.record(z.string(), z.string()).default({}),
});
export type StandingAnswers = z.infer<typeof StandingAnswers>;

export const FormField = z.object({
  id: z.string(),
  label: z.string(),
  type: z.enum(["text", "textarea", "select", "multiselect", "checkbox", "radio", "file", "date"]),
  options: z.array(z.string()).optional(),
  required: z.boolean(),
});
export type FormField = z.infer<typeof FormField>;

export const FormSpec = z.object({
  fields: z.array(FormField),
  hasCoverLetter: z.boolean(),
  hash: z.string(),
});
export type FormSpec = z.infer<typeof FormSpec>;

export const AppContent = z.object({
  cvText: z.string(),
  coverLetter: z.string().optional(),
  answers: z.record(z.string(), z.string()),
  /** Set while needs_input: the required fields the user must answer. */
  unanswered: z.array(z.object({ id: z.string(), label: z.string() })).optional(),
  /** The user's answers for this application, keyed by normalised question text (not field id), so an answer applies
   * only to the wording it was given for, and only where that wording appears once on the form; they outlive
   * re-preparation (consent isn't reused across employers). */
  userAnswers: z.record(z.string(), z.string()).optional(),
});
export type AppContent = z.infer<typeof AppContent>;
