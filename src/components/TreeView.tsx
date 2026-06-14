import { useMemo, useRef, useState } from "react";
import { Download, Maximize2, Move, ZoomIn, ZoomOut } from "lucide-react";
import type { Person } from "../types";
import { getFullName, getGenerations } from "../family";
import { chartTheme } from "../palette";
import { downloadSvgAsPng } from "../imageExport";
import { PersonNodeSvg, elbowPath } from "./chartParts";

const CARD_W = 196;
const CARD_H = 84;
const X_GAP = 54;
const Y_GAP = 92;

export function TreeView({
  people,
  allPeople,
  selectedPersonId,
  onSelect,
  theme,
}: {
  people: Person[];
  allPeople: Person[];
  selectedPersonId: string;
  onSelect: (id: string) => void;
  theme: "light" | "dark";
}) {
  const [zoom, setZoom] = useState(0.85);
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const palette = chartTheme(theme);

  const generationMap = useMemo(() => getGenerations(allPeople), [allPeople]);
  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const grouped = useMemo(() => {
    const groups = new Map<number, Person[]>();
    for (const person of people) {
      const generation = generationMap.get(person.id) ?? 0;
      groups.set(generation, [...(groups.get(generation) ?? []), person]);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a - b)
      .map(([generation, group]) => ({
        generation,
        people: group.sort((a, b) => getFullName(a).localeCompare(getFullName(b))),
      }));
  }, [generationMap, people]);

  const maxRow = Math.max(1, ...grouped.map((group) => group.people.length));
  const width = Math.max(720, maxRow * CARD_W + (maxRow - 1) * X_GAP + 96);
  const height = Math.max(420, grouped.length * CARD_H + (grouped.length - 1) * Y_GAP + 96);

  const positions = new Map<string, { x: number; y: number }>();
  grouped.forEach((group, rowIndex) => {
    const rowWidth = group.people.length * CARD_W + Math.max(0, group.people.length - 1) * X_GAP;
    const startX = (width - rowWidth) / 2;
    const y = 48 + rowIndex * (CARD_H + Y_GAP);
    group.people.forEach((person, index) => {
      positions.set(person.id, { x: startX + index * (CARD_W + X_GAP), y });
    });
  });

  const parentEdges = people.flatMap((person) =>
    person.parents
      .filter((parentId) => peopleById.has(parentId))
      .map((parentId) => ({ from: parentId, to: person.id })),
  );
  const partnerEdges = people.flatMap((person) =>
    person.partners
      .filter((partnerId) => peopleById.has(partnerId) && person.id < partnerId)
      .map((partnerId) => ({ from: person.id, to: partnerId })),
  );

  const setBoundedZoom = (next: number) =>
    setZoom(Math.min(1.6, Math.max(0.4, Number(next.toFixed(2)))));

  const onPointerDown = (event: React.PointerEvent) => {
    if ((event.target as Element).closest(".chart-node")) return;
    const node = scrollRef.current;
    if (!node) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      left: node.scrollLeft,
      top: node.scrollTop,
    };
    node.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const node = scrollRef.current;
    if (!drag.current || !node) return;
    node.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    node.scrollTop = drag.current.top - (event.clientY - drag.current.y);
  };
  const endDrag = (event: React.PointerEvent) => {
    drag.current = null;
    scrollRef.current?.releasePointerCapture?.(event.pointerId);
  };

  const onWheel = (event: React.WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setBoundedZoom(zoom + (event.deltaY > 0 ? -0.1 : 0.1));
  };

  const exportPng = () =>
    svgRef.current &&
    downloadSvgAsPng(
      svgRef.current,
      `giapha-tree-${new Date().toISOString().slice(0, 10)}.png`,
      palette.background,
    ).catch((error) => window.alert(`PNG export failed: ${(error as Error).message}`));

  if (people.length === 0) {
    return <div className="empty-state">No profiles match the current filters.</div>;
  }

  return (
    <div className="tree-stage">
      <div className="tree-toolbar">
        <span className="tree-toolbar-label">
          <Move aria-hidden size={14} /> Drag to pan · Ctrl+scroll to zoom
        </span>
        <button className="icon-button" onClick={() => setBoundedZoom(zoom - 0.1)} title="Zoom out" type="button">
          <ZoomOut aria-hidden size={17} />
        </button>
        <button className="icon-button" onClick={() => setBoundedZoom(zoom + 0.1)} title="Zoom in" type="button">
          <ZoomIn aria-hidden size={17} />
        </button>
        <button className="fit-button" onClick={() => setBoundedZoom(0.6)} title="Fit big picture" type="button">
          <Maximize2 aria-hidden size={16} /> Fit
        </button>
        <button className="zoom-button" onClick={() => setBoundedZoom(0.85)} type="button" title="Reset zoom">
          {Math.round(zoom * 100)}%
        </button>
        <button className="fit-button" onClick={exportPng} title="Download tree as PNG" type="button">
          <Download aria-hidden size={16} /> PNG
        </button>
      </div>
      <div
        className="tree-scroll"
        ref={scrollRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onWheel={onWheel}
        style={{ cursor: drag.current ? "grabbing" : "grab" }}
      >
        <svg
          ref={svgRef}
          className="tree-canvas"
          width={Math.round(width * zoom)}
          height={Math.round(height * zoom)}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Interactive family tree"
          style={{ background: palette.background }}
        >
          {parentEdges.map((edge) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={elbowPath(from.x + CARD_W / 2, from.y + CARD_H, to.x + CARD_W / 2, to.y)}
                fill="none"
                stroke={palette.edge}
                strokeWidth={2}
              />
            );
          })}
          {partnerEdges.map((edge) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            const y = from.y + CARD_H / 2;
            return (
              <line
                key={`${edge.from}-${edge.to}`}
                x1={from.x + CARD_W}
                y1={y}
                x2={to.x}
                y2={y}
                stroke={palette.partnerEdge}
                strokeWidth={3}
                strokeDasharray="6 6"
              />
            );
          })}
          {people.map((person) => {
            const position = positions.get(person.id);
            if (!position) return null;
            return (
              <PersonNodeSvg
                key={person.id}
                person={person}
                x={position.x}
                y={position.y}
                width={CARD_W}
                height={CARD_H}
                selected={person.id === selectedPersonId}
                theme={palette}
                onSelect={onSelect}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
