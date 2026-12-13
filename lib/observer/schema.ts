import { z } from "zod";
import { FIELD_KEYS } from "../types";
const short = z.string().max(180);
const fields = z.partialRecord(z.enum(FIELD_KEYS), short);
export const snapshot = z.object({
  seq: z.number().int().nonnegative(),
  lang: short,
  detected: short.optional(),
  start: z.number(),
  end: z.number(),
  recording: z.boolean(),
  phase: short,
  fields,
  previous: fields,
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
    fields: {},
    previous: {},
    validation: "",
    alerts: [],
    registers: ["", "", "", ""],
    chat: [],
    events: [],
  };
}
export const registers = ["ANC register", "Due list", "Monthly report", "Follow-up"];
