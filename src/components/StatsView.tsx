import {
  BarChart3,
  CalendarRange,
  Image as ImageIcon,
  Layers,
  MapPin,
  TrendingUp,
  Users,
} from "lucide-react";
import type { Person } from "../types";
import { computeStats, type CountItem } from "../stats";

function BarList({ items, accent }: { items: CountItem[]; accent: string }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  if (items.length === 0) return <p className="empty-note">No data yet.</p>;
  return (
    <div className="bar-list">
      {items.map((item) => (
        <div className="bar-row" key={item.label}>
          <span className="bar-label" title={item.label}>
            {item.label}
          </span>
          <span className="bar-track">
            <span
              className="bar-fill"
              style={{ width: `${(item.count / max) * 100}%`, background: accent }}
            />
          </span>
          <span className="bar-count">{item.count}</span>
        </div>
      ))}
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <article className="stat-tile">
      <span className="stat-tile-icon">{icon}</span>
      <strong>{value}</strong>
      <small>{label}</small>
      {hint ? <span className="stat-hint">{hint}</span> : null}
    </article>
  );
}

export function StatsView({ people }: { people: Person[] }) {
  const stats = computeStats(people);
  const span =
    stats.earliestBirthYear && stats.latestBirthYear
      ? `${stats.earliestBirthYear}–${stats.latestBirthYear}`
      : "—";

  return (
    <div className="stats-view">
      <div className="panel-title">
        <BarChart3 aria-hidden size={18} /> Family statistics
      </div>

      <div className="stat-tiles">
        <StatTile icon={<Users size={18} />} label="People" value={stats.total} />
        <StatTile icon={<Layers size={18} />} label="Generations" value={stats.generations} />
        <StatTile
          icon={<TrendingUp size={18} />}
          label="Living"
          value={stats.living}
          hint={`${stats.deceased} deceased · ${stats.unknownVital} unknown`}
        />
        <StatTile
          icon={<CalendarRange size={18} />}
          label="Birth-year span"
          value={span}
          hint={
            stats.averageLifespan !== null ? `Avg lifespan ${stats.averageLifespan} yrs` : undefined
          }
        />
        <StatTile
          icon={<ImageIcon size={18} />}
          label="With photo"
          value={stats.withPhoto}
          hint={`${stats.withSource} with a source`}
        />
        <StatTile
          icon={<TrendingUp size={18} />}
          label="Avg living age"
          value={stats.averageLivingAge ?? "—"}
          hint={stats.oldestLiving ? `Oldest: ${stats.oldestLiving.name} (${stats.oldestLiving.age})` : undefined}
        />
      </div>

      <div className="stats-columns">
        <section className="stats-card">
          <div className="stats-card-title">
            <Users aria-hidden size={16} /> Surnames
          </div>
          <BarList items={stats.surnames} accent="#2f7d75" />
        </section>
        <section className="stats-card">
          <div className="stats-card-title">
            <MapPin aria-hidden size={16} /> Places
          </div>
          <BarList items={stats.places} accent="#5367a6" />
        </section>
        <section className="stats-card">
          <div className="stats-card-title">
            <Users aria-hidden size={16} /> Gender mix
          </div>
          <BarList items={stats.genderBreakdown} accent="#b3862a" />
        </section>
      </div>

      <div className="stats-facts">
        {stats.longestLived ? (
          <p>
            <strong>Longest life:</strong> {stats.longestLived.name} — {stats.longestLived.years} years.
          </p>
        ) : null}
        <p>
          <strong>Records:</strong> {stats.totalEvents} timeline events · {stats.totalMemories} memories.
        </p>
      </div>
    </div>
  );
}
