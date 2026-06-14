import { useMemo, useRef } from "react";
import { Download } from "lucide-react";
import type { Person } from "../types";
import { getFullName } from "../family";
import { chartTheme } from "../palette";
import { downloadSvgAsPng } from "../imageExport";
import { PersonNodeSvg, elbowPath } from "./chartParts";

const CARD_W = 168;
const CARD_H = 60;
const COL_GAP = 70;
const MAX_GEN = 4; // focus + 4 generations of ancestors
const ROW_SLOT = 74;
const PAD = 28;

interface Placed {
  person: Person;
  gen: number;
  x: number;
  y: number;
}

export function PedigreeView({
  people,
  focusId,
  onSelect,
  theme,
}: {
  people: Person[];
  focusId: string;
  onSelect: (id: string) => void;
  theme: "light" | "dark";
}) {
  const palette = chartTheme(theme);
  const svgRef = useRef<SVGSVGElement>(null);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const { placed, edges, width, height } = useMemo(() => {
    const focus = byId.get(focusId);
    if (!focus) return { placed: [] as Placed[], edges: [] as string[][], width: 600, height: 360 };

    const orderedParents = (person: Person): Person[] => {
      const parents = person.parents
        .map((id) => byId.get(id))
        .filter((p): p is Person => Boolean(p));
      return parents
        .slice()
        .sort((a, b) => (a.gender === "male" ? -1 : b.gender === "male" ? 1 : 0))
        .slice(0, 2);
    };

    // First pass: deepest generation actually present.
    let maxDepth = 0;
    const measure = (person: Person, gen: number) => {
      maxDepth = Math.max(maxDepth, gen);
      if (gen >= MAX_GEN) return;
      for (const parent of orderedParents(person)) measure(parent, gen + 1);
    };
    measure(focus, 0);

    const slots = 2 ** maxDepth;
    const totalHeight = Math.max(340, slots * ROW_SLOT);
    const placedNodes: Placed[] = [];
    const edgeList: string[][] = [];

    const layout = (person: Person, gen: number, top: number, bottom: number) => {
      const y = (top + bottom) / 2 - CARD_H / 2;
      const x = PAD + gen * (CARD_W + COL_GAP);
      placedNodes.push({ person, gen, x, y });
      if (gen >= MAX_GEN) return;
      const parents = orderedParents(person);
      const mid = (top + bottom) / 2;
      const bands: Array<[number, number]> = [
        [top, mid],
        [mid, bottom],
      ];
      parents.forEach((parent, index) => {
        const [bandTop, bandBottom] = bands[index] ?? bands[0];
        edgeList.push([person.id, parent.id]);
        layout(parent, gen + 1, bandTop, bandBottom);
      });
    };
    layout(focus, 0, 0, totalHeight);

    return {
      placed: placedNodes,
      edges: edgeList,
      width: PAD * 2 + (maxDepth + 1) * (CARD_W + COL_GAP) - COL_GAP,
      height: totalHeight,
    };
  }, [byId, focusId]);

  const positions = new Map(placed.map((node) => [node.person.id, node]));

  const exportPng = () =>
    svgRef.current &&
    downloadSvgAsPng(
      svgRef.current,
      `giapha-pedigree-${new Date().toISOString().slice(0, 10)}.png`,
      palette.background,
    ).catch((error) => window.alert(`PNG export failed: ${(error as Error).message}`));

  if (!byId.get(focusId)) {
    return <div className="empty-state">Select a person to see their ancestry.</div>;
  }

  return (
    <div className="tree-stage">
      <div className="tree-toolbar">
        <span className="tree-toolbar-label">
          Ancestors of {getFullName(byId.get(focusId)!) || "selected person"}
        </span>
        <button className="fit-button" onClick={exportPng} title="Download pedigree as PNG" type="button">
          <Download aria-hidden size={16} /> PNG
        </button>
      </div>
      <div className="tree-scroll">
        <svg
          ref={svgRef}
          className="tree-canvas"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Pedigree chart"
          style={{ background: palette.background }}
        >
          {edges.map(([childId, parentId]) => {
            const child = positions.get(childId);
            const parent = positions.get(parentId);
            if (!child || !parent) return null;
            return (
              <path
                key={`${childId}-${parentId}`}
                d={elbowPath(
                  child.x + CARD_W,
                  child.y + CARD_H / 2,
                  parent.x,
                  parent.y + CARD_H / 2,
                  false,
                )}
                fill="none"
                stroke={palette.edge}
                strokeWidth={2}
              />
            );
          })}
          {placed.map((node) => (
            <PersonNodeSvg
              key={node.person.id}
              person={node.person}
              x={node.x}
              y={node.y}
              width={CARD_W}
              height={CARD_H}
              selected={node.person.id === focusId}
              theme={palette}
              onSelect={onSelect}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
