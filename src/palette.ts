import type { Person, WellbeingState } from "./types";

// Inline colors shared by the SVG charts so serialized PNG exports match the
// on-screen render exactly (no reliance on external stylesheets).

export const GENDER_FILL: Record<Person["gender"], string> = {
  female: "#b8577a",
  male: "#4468a9",
  nonbinary: "#2f7d75",
  unknown: "#78817d",
};

export const WELLBEING_FILL: Record<WellbeingState, string> = {
  thriving: "#2f7d75",
  stable: "#5367a6",
  "needs-attention": "#b3862a",
  critical: "#be5d4d",
  unknown: "#9aa39f",
};

export const ACCENT = "#2f7d75";

export interface ChartTheme {
  background: string;
  grid: string;
  node: string;
  nodeStroke: string;
  text: string;
  subText: string;
  edge: string;
  partnerEdge: string;
}

export const LIGHT_CHART: ChartTheme = {
  background: "#fbfbf8",
  grid: "#e6e9e3",
  node: "#ffffff",
  nodeStroke: "#cfd7d1",
  text: "#18211f",
  subText: "#60706c",
  edge: "#44605c",
  partnerEdge: "#be5d4d",
};

export const DARK_CHART: ChartTheme = {
  background: "#1b211f",
  grid: "#2b332f",
  node: "#252d2a",
  nodeStroke: "#3b453f",
  text: "#eef2ee",
  subText: "#9fb0aa",
  edge: "#7fa39b",
  partnerEdge: "#e0917f",
};

export function chartTheme(theme: "light" | "dark"): ChartTheme {
  return theme === "dark" ? DARK_CHART : LIGHT_CHART;
}
