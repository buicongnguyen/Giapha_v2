import type { FamilyEvent, Person } from "./types";
import { getFullName, normalizeRelationshipLinks } from "./family";

// GEDCOM 5.5.1 import/export.
// Reference: https://gedcom.io/specifications/ged551.pdf
// This keeps to the widely-supported LINEAGE-LINKED subset so files round-trip
// with MyHeritage, Ancestry, FamilySearch, RootsMagic, and Gramps.

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const DATE_QUALIFIERS = /\b(ABT|EST|CAL|BEF|AFT|FROM|TO|BET|AND|INT)\b/gi;

/** ISO date (yyyy, yyyy-mm, yyyy-mm-dd) -> GEDCOM date ("18 MAR 1942"). */
function toGedcomDate(iso?: string): string {
  if (!iso) return "";
  const match = iso.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!match) return iso;
  const [, year, month, day] = match;
  if (day && month) return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
  if (month) return `${MONTHS[Number(month) - 1]} ${year}`;
  return year;
}

/** GEDCOM date ("18 MAR 1942", "MAR 1942", "1942", "ABT 1900") -> ISO string. */
export function fromGedcomDate(value: string): string {
  const cleaned = value.replace(DATE_QUALIFIERS, " ").trim();
  let year = "";
  let month = "";
  let day = "";
  for (const part of cleaned.split(/\s+/)) {
    if (/^\d{4}$/.test(part)) {
      year = part;
    } else if (/^\d{1,2}$/.test(part)) {
      day = part.padStart(2, "0");
    } else {
      const index = MONTHS.indexOf(part.slice(0, 3).toUpperCase());
      if (index >= 0) month = String(index + 1).padStart(2, "0");
    }
  }
  if (year && month && day) return `${year}-${month}-${day}`;
  if (year && month) return `${year}-${month}`;
  return year;
}

function escapeValue(value: string): string {
  // A literal "@" must be doubled in GEDCOM values.
  return value.replace(/@/g, "@@").replace(/\r?\n/g, " ").trim();
}

function noteLines(level: number, text: string): string[] {
  const clean = text.replace(/@/g, "@@");
  const segments = clean.split(/\r?\n/);
  const [first, ...rest] = segments;
  const lines = [`${level} NOTE ${first ?? ""}`.trimEnd()];
  for (const segment of rest) {
    lines.push(`${level + 1} CONT ${segment}`.trimEnd());
  }
  return lines;
}

function sexCode(gender: Person["gender"]): string {
  if (gender === "male") return "M";
  if (gender === "female") return "F";
  return "U";
}

interface BuiltFamily {
  xref: string;
  husb?: string; // person id
  wife?: string;
  children: string[];
}

function keyOf(ids: string[]): string {
  return ids.filter(Boolean).slice().sort().join("&");
}

/** Derive FAM records from the person graph (couples + parent/child sets). */
function buildFamilies(people: Person[]): {
  families: BuiltFamily[];
  famcByPerson: Map<string, string>;
  famsByPerson: Map<string, string[]>;
} {
  const byId = new Map(people.map((person) => [person.id, person]));
  const groups = new Map<string, { parents: Set<string>; children: string[] }>();

  const ensure = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = { parents: new Set(), children: [] };
      groups.set(key, group);
    }
    return group;
  };

  // Families implied by shared parents.
  for (const person of people) {
    const parents = person.parents.filter((id) => byId.has(id));
    if (parents.length === 0) continue;
    const group = ensure(keyOf(parents));
    parents.forEach((id) => group.parents.add(id));
    group.children.push(person.id);
  }

  // Childless couples still form a family (marriage record).
  for (const person of people) {
    for (const partnerId of person.partners) {
      if (byId.has(partnerId) && person.id < partnerId) {
        const group = ensure(keyOf([person.id, partnerId]));
        group.parents.add(person.id);
        group.parents.add(partnerId);
      }
    }
  }

  const families: BuiltFamily[] = [];
  const famcByPerson = new Map<string, string>();
  const famsByPerson = new Map<string, string[]>();
  let counter = 1;

  for (const group of groups.values()) {
    const xref = `F${counter++}`;
    let husb: string | undefined;
    let wife: string | undefined;
    for (const id of Array.from(group.parents)) {
      const gender = byId.get(id)?.gender;
      if (gender === "male" && !husb) husb = id;
      else if (gender === "female" && !wife) wife = id;
      else if (!husb) husb = id;
      else if (!wife) wife = id;
    }

    families.push({ xref, husb, wife, children: group.children });
    for (const parentId of [husb, wife]) {
      if (!parentId) continue;
      famsByPerson.set(parentId, [...(famsByPerson.get(parentId) ?? []), xref]);
    }
    for (const childId of group.children) {
      famcByPerson.set(childId, xref);
    }
  }

  return { families, famcByPerson, famsByPerson };
}

/** Serialize people to a GEDCOM 5.5.1 string. */
export function exportGedcom(people: Person[]): string {
  const xrefByPerson = new Map(people.map((person, index) => [person.id, `I${index + 1}`]));
  const { families, famcByPerson, famsByPerson } = buildFamilies(people);
  const lines: string[] = [];
  const now = new Date();
  const headerDate = toGedcomDate(now.toISOString().slice(0, 10)).toUpperCase();

  lines.push("0 HEAD");
  lines.push("1 SOUR GIAPHA_V2");
  lines.push("2 NAME Giapha v2 — Family Tree & Heritage");
  lines.push("2 VERS 2.0");
  lines.push("1 GEDC");
  lines.push("2 VERS 5.5.1");
  lines.push("2 FORM LINEAGE-LINKED");
  lines.push("1 CHAR UTF-8");
  lines.push(`1 DATE ${headerDate}`);
  lines.push(`1 SUBM @SUB1@`);
  lines.push("0 @SUB1@ SUBM");
  lines.push("1 NAME Giapha v2");

  for (const person of people) {
    const xref = xrefByPerson.get(person.id)!;
    lines.push(`0 @${xref}@ INDI`);
    lines.push(`1 NAME ${escapeValue(person.givenName)} /${escapeValue(person.familyName)}/`);
    if (person.givenName) lines.push(`2 GIVN ${escapeValue(person.givenName)}`);
    if (person.familyName) lines.push(`2 SURN ${escapeValue(person.familyName)}`);
    if (person.nickname) lines.push(`2 NICK ${escapeValue(person.nickname)}`);
    lines.push(`1 SEX ${sexCode(person.gender)}`);

    if (person.birthDate || person.birthPlace) {
      lines.push("1 BIRT");
      if (person.birthDate) lines.push(`2 DATE ${toGedcomDate(person.birthDate)}`);
      if (person.birthPlace) lines.push(`2 PLAC ${escapeValue(person.birthPlace)}`);
    }

    if (person.vitalStatus === "deceased" || person.deathDate) {
      lines.push("1 DEAT Y");
      if (person.deathDate) lines.push(`2 DATE ${toGedcomDate(person.deathDate)}`);
    }

    if (person.occupation) lines.push(`1 OCCU ${escapeValue(person.occupation)}`);
    if (person.location) {
      lines.push("1 RESI");
      lines.push(`2 PLAC ${escapeValue(person.location)}`);
    }
    if (person.photoUrl) {
      lines.push("1 OBJE");
      lines.push(`2 FILE ${escapeValue(person.photoUrl)}`);
      lines.push("2 FORM URL");
    }
    if (person.notes) lines.push(...noteLines(1, person.notes));

    const famc = famcByPerson.get(person.id);
    if (famc) lines.push(`1 FAMC @${famc}@`);
    for (const fams of famsByPerson.get(person.id) ?? []) {
      lines.push(`1 FAMS @${fams}@`);
    }
  }

  for (const family of families) {
    lines.push(`0 @${family.xref}@ FAM`);
    if (family.husb) lines.push(`1 HUSB @${xrefByPerson.get(family.husb)}@`);
    if (family.wife) lines.push(`1 WIFE @${xrefByPerson.get(family.wife)}@`);
    for (const childId of family.children) {
      const childXref = xrefByPerson.get(childId);
      if (childXref) lines.push(`1 CHIL @${childXref}@`);
    }
  }

  lines.push("0 TRLR");
  return lines.join("\n");
}

interface GedNode {
  level: number;
  tag: string;
  xref?: string;
  value: string;
  children: GedNode[];
}

function tokenize(text: string): GedNode[] {
  const roots: GedNode[] = [];
  const stack: GedNode[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^﻿/, "").trimEnd();
    if (!line.trim()) continue;
    const head = line.match(/^(\d+)\s+(.*)$/);
    if (!head) continue;
    const level = Number(head[1]);
    const rest = head[2];

    let xref: string | undefined;
    let tag = "";
    let value = "";
    const withXref = rest.match(/^(@[^@]+@)\s+(\S+)(?:\s(.*))?$/);
    if (withXref) {
      xref = withXref[1].replace(/@/g, "");
      tag = withXref[2];
      value = withXref[3] ?? "";
    } else {
      const plain = rest.match(/^(\S+)(?:\s(.*))?$/);
      if (!plain) continue;
      tag = plain[1];
      value = plain[2] ?? "";
    }

    const node: GedNode = { level, tag, xref, value: value.replace(/@@/g, "@"), children: [] };
    while (stack.length && stack[stack.length - 1].level >= level) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].children.push(node);
    }
    stack.push(node);
  }

  return roots;
}

function child(node: GedNode, tag: string): GedNode | undefined {
  return node.children.find((entry) => entry.tag === tag);
}

function readNote(node: GedNode): string {
  let text = node.value;
  for (const entry of node.children) {
    if (entry.tag === "CONT") text += `\n${entry.value}`;
    else if (entry.tag === "CONC") text += entry.value;
  }
  return text;
}

function eventFrom(
  id: string,
  type: FamilyEvent["type"],
  title: string,
  date: string,
  place: string,
): FamilyEvent {
  return {
    id,
    date,
    type,
    title,
    note: "",
    location: place,
    confidence: "likely",
  };
}

/** Parse a GEDCOM string into normalized people. Throws if no individuals found. */
export function parseGedcom(text: string): Person[] {
  const roots = tokenize(text);
  const indiNodes = roots.filter((node) => node.tag === "INDI" && node.xref);
  const famNodes = roots.filter((node) => node.tag === "FAM" && node.xref);

  if (indiNodes.length === 0) {
    throw new Error("No INDI (individual) records found — is this a GEDCOM file?");
  }

  const idByXref = new Map<string, string>();
  indiNodes.forEach((node, index) => {
    const clean = (node.xref ?? `I${index}`).replace(/[^A-Za-z0-9]/g, "").toLowerCase();
    idByXref.set(node.xref!, `g-${index + 1}-${clean || index}`);
  });

  const parentsByChild = new Map<string, string[]>();
  const childrenByParent = new Map<string, string[]>();
  const partnersByPerson = new Map<string, Set<string>>();

  const addPartner = (a?: string, b?: string) => {
    if (!a || !b) return;
    if (!partnersByPerson.has(a)) partnersByPerson.set(a, new Set());
    if (!partnersByPerson.has(b)) partnersByPerson.set(b, new Set());
    partnersByPerson.get(a)!.add(b);
    partnersByPerson.get(b)!.add(a);
  };

  for (const fam of famNodes) {
    const husbXref = child(fam, "HUSB")?.value.replace(/@/g, "");
    const wifeXref = child(fam, "WIFE")?.value.replace(/@/g, "");
    const husbId = husbXref ? idByXref.get(husbXref) : undefined;
    const wifeId = wifeXref ? idByXref.get(wifeXref) : undefined;
    addPartner(husbId, wifeId);

    const childIds = fam.children
      .filter((entry) => entry.tag === "CHIL")
      .map((entry) => idByXref.get(entry.value.replace(/@/g, "")))
      .filter((value): value is string => Boolean(value));

    for (const childId of childIds) {
      const parents = [husbId, wifeId].filter((value): value is string => Boolean(value));
      parentsByChild.set(childId, [...(parentsByChild.get(childId) ?? []), ...parents]);
      for (const parentId of parents) {
        childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), childId]);
      }
    }
  }

  const people: Person[] = indiNodes.map((node, index) => {
    const id = idByXref.get(node.xref!)!;
    const nameNode = child(node, "NAME");
    const rawName = nameNode?.value ?? "";
    const surnameMatch = rawName.match(/\/(.*)\//);
    const familyName = child(nameNode ?? node, "SURN")?.value ?? surnameMatch?.[1] ?? "";
    const givenName =
      child(nameNode ?? node, "GIVN")?.value ?? rawName.replace(/\/.*\//, "").trim();

    const sex = child(node, "SEX")?.value?.toUpperCase();
    const gender: Person["gender"] =
      sex === "M" ? "male" : sex === "F" ? "female" : "unknown";

    const birth = child(node, "BIRT");
    const death = child(node, "DEAT");
    const birthDate = birth ? fromGedcomDate(child(birth, "DATE")?.value ?? "") : "";
    const birthPlace = birth ? child(birth, "PLAC")?.value ?? "" : "";
    const deathDate = death ? fromGedcomDate(child(death, "DATE")?.value ?? "") : "";
    const occupation = child(node, "OCCU")?.value ?? "";
    const residence = child(node, "RESI");
    const location = residence ? child(residence, "PLAC")?.value ?? "" : "";
    const photoUrl = child(child(node, "OBJE") ?? node, "FILE")?.value ?? "";
    const noteNode = child(node, "NOTE");
    const notes = noteNode ? readNote(noteNode) : "";

    const events: FamilyEvent[] = [];
    if (birthDate || birthPlace) {
      events.push(eventFrom(`${id}-birth`, "birth", "Birth", birthDate, birthPlace));
    }
    if (deathDate || death) {
      events.push(eventFrom(`${id}-death`, "death", "Death", deathDate, ""));
    }

    return {
      id,
      givenName: givenName.trim(),
      familyName: familyName.trim(),
      gender,
      birthDate,
      deathDate,
      birthPlace,
      location,
      occupation,
      photoUrl,
      vitalStatus: deathDate || death ? "deceased" : "unknown",
      wellbeing: "unknown",
      contactState: "unknown",
      privacy: "family",
      tags: [],
      notes,
      parents: parentsByChild.get(id) ?? [],
      partners: Array.from(partnersByPerson.get(id) ?? []),
      children: childrenByParent.get(id) ?? [],
      sourceIds: [],
      memories: [],
      events,
    } satisfies Person;
  });

  return normalizeRelationshipLinks(people);
}

export function gedcomFileName(): string {
  return `giapha-family-${new Date().toISOString().slice(0, 10)}.ged`;
}

/** Quick sanity helper used by the in-app self-test. */
export function describeGedcomRoundtrip(people: Person[]): string {
  const exported = exportGedcom(people);
  const reparsed = parseGedcom(exported);
  return `${reparsed.length} people, ${exported.split("\n").length} lines (e.g. ${
    getFullName(reparsed[0]) || "unnamed"
  })`;
}
