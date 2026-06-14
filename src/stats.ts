import type { Person } from "./types";
import { calculateAge, getFullName, getGenerations } from "./family";

export interface CountItem {
  label: string;
  count: number;
}

export interface FamilyStats {
  total: number;
  living: number;
  deceased: number;
  unknownVital: number;
  genderBreakdown: CountItem[];
  generations: number;
  surnames: CountItem[];
  places: CountItem[];
  withPhoto: number;
  withSource: number;
  averageLifespan: number | null;
  longestLived: { name: string; years: number } | null;
  averageLivingAge: number | null;
  oldestLiving: { name: string; age: number } | null;
  totalEvents: number;
  totalMemories: number;
  earliestBirthYear: number | null;
  latestBirthYear: number | null;
}

function topCounts(values: string[], limit = 8): CountItem[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);
}

function yearOf(date?: string): number | null {
  if (!date) return null;
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : null;
}

export function computeStats(people: Person[]): FamilyStats {
  const total = people.length;
  const living = people.filter((person) => person.vitalStatus === "living").length;
  const deceased = people.filter((person) => person.vitalStatus === "deceased").length;
  const unknownVital = total - living - deceased;

  const generationMap = getGenerations(people);
  const generationValues = Array.from(generationMap.values());
  const generations =
    generationValues.length > 0 ? Math.max(...generationValues) - Math.min(...generationValues) + 1 : 0;

  const lifespans: number[] = [];
  let longestLived: { name: string; years: number } | null = null;
  for (const person of people) {
    if (person.vitalStatus === "deceased" && person.birthDate && person.deathDate) {
      const years = calculateAge(person);
      if (years !== null) {
        lifespans.push(years);
        if (!longestLived || years > longestLived.years) {
          longestLived = { name: getFullName(person), years };
        }
      }
    }
  }
  const averageLifespan =
    lifespans.length > 0
      ? Math.round(lifespans.reduce((sum, value) => sum + value, 0) / lifespans.length)
      : null;

  const livingAges: number[] = [];
  let oldestLiving: { name: string; age: number } | null = null;
  for (const person of people) {
    if (person.vitalStatus === "living") {
      const age = calculateAge(person);
      if (age !== null) {
        livingAges.push(age);
        if (!oldestLiving || age > oldestLiving.age) {
          oldestLiving = { name: getFullName(person), age };
        }
      }
    }
  }
  const averageLivingAge =
    livingAges.length > 0
      ? Math.round(livingAges.reduce((sum, value) => sum + value, 0) / livingAges.length)
      : null;

  const birthYears = people
    .map((person) => yearOf(person.birthDate))
    .filter((value): value is number => value !== null);

  const genderLabels: Record<Person["gender"], string> = {
    female: "Female",
    male: "Male",
    nonbinary: "Nonbinary",
    unknown: "Unknown",
  };

  return {
    total,
    living,
    deceased,
    unknownVital,
    genderBreakdown: topCounts(people.map((person) => genderLabels[person.gender]), 4),
    generations,
    surnames: topCounts(people.map((person) => person.familyName)),
    places: topCounts(
      people.flatMap((person) => [person.location ?? "", person.birthPlace ?? ""]),
    ),
    withPhoto: people.filter((person) => Boolean(person.photoUrl)).length,
    withSource: people.filter((person) => (person.sourceIds ?? []).length > 0).length,
    averageLifespan,
    longestLived,
    averageLivingAge,
    oldestLiving,
    totalEvents: people.reduce((sum, person) => sum + person.events.length, 0),
    totalMemories: people.reduce((sum, person) => sum + (person.memories?.length ?? 0), 0),
    earliestBirthYear: birthYears.length ? Math.min(...birthYears) : null,
    latestBirthYear: birthYears.length ? Math.max(...birthYears) : null,
  };
}

export interface UpcomingBirthday {
  personId: string;
  name: string;
  date: string;
  inDays: number;
  turning: number | null;
}

/** Living people whose birthday falls within `withinDays` from today. */
export function upcomingBirthdays(people: Person[], withinDays = 45): UpcomingBirthday[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const results: UpcomingBirthday[] = [];

  for (const person of people) {
    if (person.vitalStatus === "deceased" || !person.birthDate) continue;
    const parsed = new Date(`${person.birthDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) continue;

    let next = new Date(today.getFullYear(), parsed.getMonth(), parsed.getDate());
    next.setHours(0, 0, 0, 0);
    if (next.getTime() < today.getTime()) {
      next = new Date(today.getFullYear() + 1, parsed.getMonth(), parsed.getDate());
    }
    const inDays = Math.round((next.getTime() - today.getTime()) / 86_400_000);
    if (inDays > withinDays) continue;

    const turning = parsed.getFullYear() > 0 ? next.getFullYear() - parsed.getFullYear() : null;
    results.push({
      personId: person.id,
      name: getFullName(person),
      date: person.birthDate,
      inDays,
      turning,
    });
  }

  return results.sort((a, b) => a.inDays - b.inDays);
}
