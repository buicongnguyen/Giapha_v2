import type { Person } from "../types";
import { calculateAge, getFullName, getInitials } from "../family";
import { ACCENT, GENDER_FILL, WELLBEING_FILL, type ChartTheme } from "../palette";

function trimText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export interface NodeBox {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function PersonNodeSvg({
  person,
  x,
  y,
  width,
  height,
  selected,
  theme,
  onSelect,
}: NodeBox & {
  selected: boolean;
  theme: ChartTheme;
  onSelect: (id: string) => void;
}) {
  const age = calculateAge(person);
  const lifespan = person.deathDate
    ? `${person.birthDate?.slice(0, 4) ?? "?"}–${person.deathDate.slice(0, 4)}`
    : age !== null
      ? `Age ${age}`
      : person.birthDate
        ? `b. ${person.birthDate.slice(0, 4)}`
        : "Dates unknown";

  return (
    <g
      className="chart-node"
      role="button"
      tabIndex={0}
      aria-label={`Select ${getFullName(person)}`}
      onClick={() => onSelect(person.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(person.id);
        }
      }}
      style={{ cursor: "pointer" }}
    >
      <rect
        x={x}
        y={y}
        rx={10}
        width={width}
        height={height}
        fill={theme.node}
        stroke={selected ? ACCENT : theme.nodeStroke}
        strokeWidth={selected ? 3 : 1.4}
      />
      <rect x={x} y={y} rx={10} width={7} height={height} fill={GENDER_FILL[person.gender]} />
      <circle cx={x + 32} cy={y + height / 2} r={18} fill={GENDER_FILL[person.gender]} />
      <circle
        cx={x + 45}
        cy={y + height / 2 + 13}
        r={5.5}
        fill={WELLBEING_FILL[person.wellbeing]}
        stroke={theme.node}
        strokeWidth={2}
      />
      <text
        x={x + 32}
        y={y + height / 2 + 4}
        textAnchor="middle"
        fontSize={12}
        fontWeight={800}
        fill="#ffffff"
      >
        {getInitials(person)}
      </text>
      <text x={x + 60} y={y + height / 2 - 6} fontSize={13.5} fontWeight={800} fill={theme.text}>
        {trimText(getFullName(person) || "Unnamed", 18)}
      </text>
      <text x={x + 60} y={y + height / 2 + 13} fontSize={11.5} fontWeight={600} fill={theme.subText}>
        {trimText(lifespan, 22)}
      </text>
    </g>
  );
}

export function elbowPath(x1: number, y1: number, x2: number, y2: number, vertical = true) {
  if (vertical) {
    const midY = y1 + (y2 - y1) / 2;
    return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
  }
  const midX = x1 + (x2 - x1) / 2;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}
