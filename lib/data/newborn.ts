import { addDays } from "../extract/dates";

// Routine HBNC demo only. Day 1 is the birth date. Special discharge
// schedules need programme review and cannot be inferred from an ANC visit.
export interface Newborn {
  birth: string;
  setting: "home" | "facility";
  recordedAt: number;
  completed: { day: number; date: string; at: number }[];
}

export function newbornSchedule(record: Newborn) {
  const days = record.setting === "home" ? [1, 3, 7, 14, 21, 28, 42] : [3, 7, 14, 21, 28, 42];
  return days.map((day) => ({
    day,
    date: addDays(record.birth, day - 1),
    done: record.completed.some((c) => c.day === day),
  }));
}
