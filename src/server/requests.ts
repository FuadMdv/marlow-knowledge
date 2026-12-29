import { z } from "zod";
import { SOURCES } from "@/lib/types";

const question = z.string().trim().min(3, "Write a question.").max(400, "Keep the question under 400 characters.");

export const signInSchema = z.object({
  email: z.string().trim().min(3, "Write your email.").max(200),
  password: z.string().min(1, "Write your password.").max(200),
});
export const sessionSchema = z.object({ personId: z.string().max(40) });
export const askSchema = z.object({ question });
export const searchSchema = z.object({ q: question });
export const documentsSchema = z.object({ source: z.enum(SOURCES).optional() });
export const syncSchema = z.object({ source: z.enum(SOURCES).optional() });

export const feedbackSchema = z.object({
  isHelpful: z.boolean(),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").default(""),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

export const rulingSchema = z.object({
  correctStatementId: z.string().max(300),
  note: z.string().trim().min(5, "Say in a few words why this one is right.").max(500),
});
export type RulingInput = z.infer<typeof rulingSchema>;

export const gapSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("answered"), documentId: z.string("Choose the document that answers it.").max(200) }),
  z.object({ status: z.literal("dismissed") }),
  z.object({ status: z.literal("open") }),
]);
export type GapInput = z.infer<typeof gapSchema>;
