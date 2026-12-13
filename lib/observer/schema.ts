import { z } from "zod";
import { FIELD_KEYS } from "../types";
const short = z.string().max(180);
const fields = z.partialRecord(z.enum(FIELD_KEYS), short);
const activity = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("attempt"),
    patient: short,
    reason: z.enum(["absent", "declined", "unreachable", "reschedule"]),
    revisit: short.optional(),
  }),
  z.object({
    kind: z.literal("referral"),
    patient: short,
    date: short,
    status: z.enum(["transport", "pending", "planned", "unreachable", "arrived"]),
  }),
]);
export type Activity = z.infer<typeof activity>;
export const snapshot = z.object({
  seq: z.number().int().nonnegative(),
  lang: short,
  detected: short.optional(),
  start: z.number(),
  end: z.number(),
  recording: z.boolean(),
  phase: short,
  activity: activity.nullable().default(null),
  fields,
  previous: fields,
  sources: z.partialRecord(z.enum(FIELD_KEYS), z.enum(["Register", "Voice", "Text", "Tap", "Updated"])).default({}),
  validation: short,
  alerts: z.array(z.string().max(800)).max(12),
  registers: z.array(short).length(4),
  chat: z.array(z.object({ who: short, text: z.string().max(2400) })).max(24),
  events: z.array(z.object({ label: short, at: z.number(), ms: z.number().optional(), warn: z.boolean() })).max(60),
});
export type Snapshot = z.infer<typeof snapshot>;
export function blank(lang = "English"): Snapshot {
  return {
    seq: 0,
    lang,
    start: 0,
    end: 0,
    recording: false,
    phase: "Ready",
    activity: null,
    fields: {},
    previous: {},
    sources: {},
    validation: "",
    alerts: [],
    registers: ["", "", "", ""],
    chat: [],
    events: [],
  };
}
export const registers = ["ANC register", "Due list", "Monthly report", "Follow-up"];

export function registerNames(card: Activity | null) {
  if (!card) return registers;
  return [card.kind === "attempt" ? "Visit attempts" : "Referral log", ...registers.slice(1)];
}
