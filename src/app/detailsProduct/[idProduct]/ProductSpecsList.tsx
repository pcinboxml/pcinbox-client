"use client";

import { useEffect, useMemo, useState } from "react";
import type { IconType } from "react-icons";
import {
  MdBolt,
  MdDesktopWindows,
  MdDeveloperBoard,
  MdGraphicEq,
  MdInfoOutline,
  MdKeyboardArrowDown,
  MdListAlt,
  MdMemory,
  MdPalette,
  MdSettings,
  MdSpeed,
  MdStorage,
  MdStraighten,
  MdTune,
  MdUsb,
  MdVerifiedUser,
  MdVideocam,
  MdWifi,
} from "react-icons/md";
import { buildSpecGroups, type SpecItem } from "./specGrouping";

const GROUP_ICONS: Record<string, IconType> = {
  "Peso y dimensiones": MdStraighten,
  "Puertos e interfaces": MdUsb,
  "Control de energía": MdBolt,
  Conectividad: MdWifi,
  Procesador: MdDeveloperBoard,
  Memoria: MdMemory,
  Almacenamiento: MdStorage,
  Pantalla: MdDesktopWindows,
  Gráficos: MdVideocam,
  Audio: MdGraphicEq,
  "Sistema y software": MdSettings,
  Diseño: MdPalette,
  Desempeño: MdSpeed,
  Garantía: MdVerifiedUser,
  "Información general": MdInfoOutline,
  Especificaciones: MdListAlt,
};

const INITIAL_VISIBLE = 16;

type ProductSpecsListProps = {
  caracteristicas: unknown;
  productKey?: string | number;
  /** PC gamer / estación de trabajo: lista plana, sin tarjetas agrupadas. */
  isPc?: boolean;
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
  isPc = false,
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
      {isPc ? (
        <div className="dp-specs-flat">
          {shown.map((item, i) => (
            <div key={`${item.prop ?? "spec"}-${i}`} className="dp-spec-row">
              <span className="dp-spec-key">{item.prop}</span>
              <span className="dp-spec-val">{item.value}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="dp-specs-grid">
          {groups.map((group) => {
            const Icon = GROUP_ICONS[group.title] ?? MdTune;
            return (
              <section key={group.title} className="dp-spec-group">
                <header className="dp-spec-group-head">
                  <span className="dp-spec-group-icon" aria-hidden>
                    <Icon size={18} />
                  </span>
                  <h5 className="dp-spec-group-title">{group.title}</h5>
                  <span className="dp-spec-group-count">
                    {group.items.length}
                  </span>
                </header>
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
            );
          })}
        </div>
      )}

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
