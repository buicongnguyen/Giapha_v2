import { useMemo, useRef } from "react";
import { Download } from "lucide-react";
import type { Person } from "../types";
import { getFullName } from "../family";
import { chartTheme } from "../palette";
import { downloadSvgAsPng } from "../imageExport";
import { PersonNodeSvg, elbowPath } from "./chartParts";

const CARD_W = 176;
const CARD_H = 66;
const X_GAP = 26;
const ROW_H = 116;
const PAD = 28;

interface Placed {
  person: Person;
  depth: number;
  x: number;
  y: number;
}

export function DescendantsView({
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

    const placedNodes: Placed[] = [];
    const edgeList: string[][] = [];
    const visited = new Set<string>();
    let leaf = 0;
    let maxDepth = 0;

    const place = (person: Person, depth: number): number => {
      visited.add(person.id);
      maxDepth = Math.max(maxDepth, depth);
      const children = person.children
        .map((id) => byId.get(id))
        .filter((p): p is Person => p !== undefined && !visited.has(p.id));

      let slot: number;
      if (children.length === 0) {
        slot = leaf;
        leaf += 1;
      } else {
        const childSlots = children.map((child) => {
          edgeList.push([person.id, child.id]);
          return place(child, depth + 1);
        });
        slot = (childSlots[0] + childSlots[childSlots.length - 1]) / 2;
      }

      placedNodes.push({
        person,
        depth,
        x: PAD + slot * (CARD_W + X_GAP),
        y: PAD + depth * ROW_H,
      });
      return slot;
    };

    place(focus, 0);

    return {
      placed: placedNodes,
      edges: edgeList,
      width: Math.max(600, PAD * 2 + Math.max(1, leaf) * (CARD_W + X_GAP) - X_GAP),
      height: Math.max(320, PAD * 2 + (maxDepth + 1) * ROW_H - (ROW_H - CARD_H)),
    };
  }, [byId, focusId]);

  const positions = new Map(placed.map((node) => [node.person.id, node]));
  const focus = byId.get(focusId);

  const exportPng = () =>
    svgRef.current &&
    downloadSvgAsPng(
      svgRef.current,
      `giapha-descendants-${new Date().toISOString().slice(0, 10)}.png`,
      palette.background,
    ).catch((error) => window.alert(`PNG export failed: ${(error as Error).message}`));

  if (!focus) {
    return <div className="empty-state">Select a person to see their descendants.</div>;
  }

  if (placed.length <= 1) {
    return (
      <div className="tree-stage">
        <div className="tree-toolbar">
          <span className="tree-toolbar-label">Descendants of {getFullName(focus)}</span>
        </div>
        <div className="empty-state">{getFullName(focus)} has no descendants recorded yet.</div>
      </div>
    );
  }

  return (
    <div className="tree-stage">
      <div className="tree-toolbar">
        <span className="tree-toolbar-label">Descendants of {getFullName(focus)}</span>
        <button className="fit-button" onClick={exportPng} title="Download descendants as PNG" type="button">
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
          aria-label="Descendants chart"
          style={{ background: palette.background }}
        >
          {edges.map(([parentId, childId]) => {
            const parent = positions.get(parentId);
            const child = positions.get(childId);
            if (!parent || !child) return null;
            return (
              <path
                key={`${parentId}-${childId}`}
                d={elbowPath(
                  parent.x + CARD_W / 2,
                  parent.y + CARD_H,
                  child.x + CARD_W / 2,
                  child.y,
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
