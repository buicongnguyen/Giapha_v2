import { useMemo, useState } from "react";
import { ArrowLeftRight, GitBranch, Users } from "lucide-react";
import type { Person } from "../types";
import { getFullName } from "../family";
import { relationshipBetween } from "../relationships";

function sortedPeople(people: Person[]): Person[] {
  return people.slice().sort((a, b) => getFullName(a).localeCompare(getFullName(b)));
}

export function RelationshipView({
  people,
  selectedId,
  onSelect,
}: {
  people: Person[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const options = useMemo(() => sortedPeople(people), [people]);
  const [personA, setPersonA] = useState(selectedId || options[0]?.id || "");
  const [personB, setPersonB] = useState(
    options.find((p) => p.id !== (selectedId || options[0]?.id))?.id ?? "",
  );

  const a = people.find((p) => p.id === personA);
  const b = people.find((p) => p.id === personB);
  const result = useMemo(
    () => (a && b ? relationshipBetween(people, personA, personB) : null),
    [people, personA, personB, a, b],
  );

  const swap = () => {
    setPersonA(personB);
    setPersonB(personA);
  };

  return (
    <div className="relationship-view">
      <div className="panel-title">
        <GitBranch aria-hidden size={18} /> Relationship calculator
      </div>
      <p className="empty-note">
        Pick two people to see how they are related. The calculator finds their nearest common
        ancestor and works out the exact kinship term.
      </p>

      <div className="relationship-controls">
        <label className="field">
          <span>Person A</span>
          <select value={personA} onChange={(event) => setPersonA(event.target.value)}>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {getFullName(person) || "Unnamed"}
              </option>
            ))}
          </select>
        </label>
        <button className="icon-button swap-button" onClick={swap} title="Swap" type="button">
          <ArrowLeftRight aria-hidden size={18} />
        </button>
        <label className="field">
          <span>Person B</span>
          <select value={personB} onChange={(event) => setPersonB(event.target.value)}>
            {options.map((person) => (
              <option key={person.id} value={person.id}>
                {getFullName(person) || "Unnamed"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {result && a && b ? (
        <div className="relationship-result">
          <p className="relationship-sentence">
            <strong>{getFullName(b) || "Person B"}</strong> is{" "}
            <strong>{getFullName(a) || "Person A"}</strong>’s
          </p>
          <p className="relationship-label">{result.label}</p>
          <p className="relationship-detail">{result.detail}</p>
          {result.commonAncestorId ? (
            <button
              className="relationship-ancestor"
              type="button"
              onClick={() => onSelect(result.commonAncestorId!)}
            >
              <Users aria-hidden size={15} />
              View common ancestor
            </button>
          ) : null}
        </div>
      ) : (
        <p className="empty-note">Add more people to compare relationships.</p>
      )}
    </div>
  );
}
