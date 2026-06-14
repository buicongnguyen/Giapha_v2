import type { Person } from "./types";
import { getFullName } from "./family";

// Relationship calculator — determines kinship between any two people by
// locating their nearest common ancestor and comparing generation distances.
// Algorithm follows the standard cousin/removed model used by FamilySearch and
// other genealogy tools: cousin degree = (min distance - 1), removed = |d1 - d2|.

export interface RelationshipResult {
  label: string;
  commonAncestorId: string | null;
  detail: string;
}

/** Map of ancestorId -> shortest generation distance (self = 0). */
export function ancestorDistances(people: Person[], startId: string): Map<string, number> {
  const byId = new Map(people.map((person) => [person.id, person]));
  const distances = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];

  while (queue.length) {
    const { id, depth } = queue.shift()!;
    const existing = distances.get(id);
    if (existing !== undefined && existing <= depth) continue;
    distances.set(id, depth);
    const person = byId.get(id);
    if (!person) continue;
    for (const parentId of person.parents) {
      if (byId.has(parentId)) queue.push({ id: parentId, depth: depth + 1 });
    }
  }

  return distances;
}

/** All descendants of a person (excludes self). */
export function descendantIds(people: Person[], startId: string): Set<string> {
  const byId = new Map(people.map((person) => [person.id, person]));
  const result = new Set<string>();
  const stack = [...(byId.get(startId)?.children ?? [])];

  while (stack.length) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    result.add(id);
    const person = byId.get(id);
    if (person) stack.push(...person.children);
  }

  return result;
}

const ORDINALS = [
  "zeroth",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];

function ordinal(n: number): string {
  return ORDINALS[n] ?? `${n}th`;
}

function removedText(n: number): string {
  if (n === 0) return "";
  if (n === 1) return " once removed";
  if (n === 2) return " twice removed";
  if (n === 3) return " three times removed";
  return ` ${n} times removed`;
}

/** "great-great-" prefix for ancestor/descendant chains. */
function greatPrefix(extra: number): string {
  if (extra <= 0) return "";
  if (extra === 1) return "great-";
  return `${"great-".repeat(extra)}`;
}

function gendered(gender: Person["gender"], male: string, female: string, neutral: string): string {
  if (gender === "male") return male;
  if (gender === "female") return female;
  return neutral;
}

function ancestorTerm(distance: number, gender: Person["gender"]): string {
  if (distance === 1) return gendered(gender, "father", "mother", "parent");
  if (distance === 2)
    return `${gendered(gender, "grandfather", "grandmother", "grandparent")}`;
  const extra = distance - 2;
  return `${greatPrefix(extra)}${gendered(gender, "grandfather", "grandmother", "grandparent")}`;
}

function descendantTerm(distance: number, gender: Person["gender"]): string {
  if (distance === 1) return gendered(gender, "son", "daughter", "child");
  if (distance === 2) return gendered(gender, "grandson", "granddaughter", "grandchild");
  const extra = distance - 2;
  return `${greatPrefix(extra)}${gendered(gender, "grandson", "granddaughter", "grandchild")}`;
}

function auntUncleTerm(gap: number, gender: Person["gender"]): string {
  // gap = generation difference. gap 1 = aunt/uncle, 2 = great-aunt/uncle, ...
  const base = gendered(gender, "uncle", "aunt", "aunt/uncle");
  return `${greatPrefix(gap - 1)}${base}`;
}

function nieceNephewTerm(gap: number, gender: Person["gender"]): string {
  const base = gendered(gender, "nephew", "niece", "niece/nephew");
  return `${greatPrefix(gap - 1)}${base}`;
}

/**
 * Describe how person B relates to person A ("B is A's ___").
 */
export function relationshipBetween(
  people: Person[],
  aId: string,
  bId: string,
): RelationshipResult {
  const byId = new Map(people.map((person) => [person.id, person]));
  const a = byId.get(aId);
  const b = byId.get(bId);
  if (!a || !b) return { label: "Unknown", commonAncestorId: null, detail: "Person not found." };

  if (aId === bId) {
    return { label: "Same person", commonAncestorId: aId, detail: "These are the same profile." };
  }

  if (a.partners.includes(bId)) {
    return {
      label: gendered(b.gender, "Husband", "Wife", "Partner / spouse"),
      commonAncestorId: null,
      detail: `${getFullName(b)} is the partner of ${getFullName(a)}.`,
    };
  }

  const ancestorsA = ancestorDistances(people, aId);
  const ancestorsB = ancestorDistances(people, bId);

  let best: { id: string; dA: number; dB: number } | null = null;
  for (const [id, dA] of ancestorsA) {
    const dB = ancestorsB.get(id);
    if (dB === undefined) continue;
    if (!best || dA + dB < best.dA + best.dB) best = { id, dA, dB };
  }

  if (!best) {
    return {
      label: "No blood relationship",
      commonAncestorId: null,
      detail: "No common ancestor was found in this tree.",
    };
  }

  const { id: ancestorId, dA, dB } = best;
  const ancestorName = getFullName(byId.get(ancestorId)!) || "a shared ancestor";
  const via = `Common ancestor: ${ancestorName}.`;

  // Direct line.
  if (dA === 0) {
    return { label: capitalize(descendantTerm(dB, b.gender)), commonAncestorId: ancestorId, detail: `${getFullName(b)} is a direct descendant of ${getFullName(a)}.` };
  }
  if (dB === 0) {
    return { label: capitalize(ancestorTerm(dA, b.gender)), commonAncestorId: ancestorId, detail: `${getFullName(b)} is a direct ancestor of ${getFullName(a)}.` };
  }

  // Siblings.
  if (dA === 1 && dB === 1) {
    return {
      label: gendered(b.gender, "Brother", "Sister", "Sibling"),
      commonAncestorId: ancestorId,
      detail: via,
    };
  }

  const min = Math.min(dA, dB);
  const gap = Math.abs(dA - dB);

  // Aunt/uncle or niece/nephew (one party is a direct child of the common ancestor line).
  if (min === 1) {
    // dB > dA: B is further from ancestor -> B is the niece/nephew of A.
    const label = dB > dA ? nieceNephewTerm(gap, b.gender) : auntUncleTerm(gap, b.gender);
    return { label: capitalize(label), commonAncestorId: ancestorId, detail: via };
  }

  // Cousins.
  const degree = min - 1;
  const label = `${capitalize(ordinal(degree))} cousin${removedText(gap)}`;
  return { label, commonAncestorId: ancestorId, detail: via };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
