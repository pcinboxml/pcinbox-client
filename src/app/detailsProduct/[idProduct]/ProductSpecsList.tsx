"use client";

import { useEffect, useMemo, useState } from "react";
import { MdKeyboardArrowDown } from "react-icons/md";
import { buildSpecGroups, type SpecItem } from "./specGrouping";


const INITIAL_VISIBLE = 16;

type ProductSpecsListProps = {
  caracteristicas: unknown;
  productKey?: string | number;
};

function parseSpecs(raw: unknown): SpecItem[] {
  try {
    const parsed =
      typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item === "object" &&
        (String((item as SpecItem).prop ?? "").trim() ||
          String((item as SpecItem).value ?? "").trim()),
    ) as SpecItem[];
  } catch {
    return [];
  }
}

export default function ProductSpecsList({
  caracteristicas,
  productKey,
}: ProductSpecsListProps) {
  const specs = useMemo(
    () => parseSpecs(caracteristicas),
    [caracteristicas],
  );
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [productKey, caracteristicas]);

  const shown = expanded ? specs : specs.slice(0, INITIAL_VISIBLE);
  const groups = useMemo(() => buildSpecGroups(shown), [shown]);

  if (specs.length === 0) {
    return (
      <p className="dp-specs-empty">Sin especificaciones disponibles.</p>
    );
  }

  const remaining = Math.max(0, specs.length - INITIAL_VISIBLE);
  const canShowMore = !expanded && remaining > 0;

  return (
    <>
      <div className="dp-specs-grid">
        {groups.map((group) => (
          <section key={group.title} className="dp-spec-group">
            <h5 className="dp-spec-group-title">{group.title}</h5>
            <div className="dp-spec-group-body">
              {group.items.map((item, i) => (
                <div
                  key={`${item.prop ?? "spec"}-${i}`}
                  className="dp-spec-row"
                >
                  <span className="dp-spec-key">{item.prop}</span>
                  <span className="dp-spec-val">{item.value}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {canShowMore ? (
        <div className="dp-specs-more-wrap">
          <button
            type="button"
            className="dp-specs-more-btn"
            onClick={() => setExpanded(true)}
          >
            Ver más especificaciones
            <span className="dp-specs-more-count">(+{remaining})</span>
            <MdKeyboardArrowDown
              size={20}
              aria-hidden
              className="dp-specs-more-icon"
            />
          </button>
        </div>
      ) : null}
    </>
  );
}
