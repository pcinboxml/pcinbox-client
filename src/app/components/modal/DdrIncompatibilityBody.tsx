"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type ProductI from "@/app/interfaces/products/product.interface";
import type { DdrIncompatibility } from "@/app/utils/componentCompatibility";

function truncateName(name: string, max = 56): string {
  const text = String(name ?? "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function resolveProductImageSrc(product?: ProductI | null): string {
  if (!product) return "/imagen-no-encontrada.png";
  const raw =
    (product as any).imageUrl ??
    (product as any).image_url ??
    (product as any).imageUrls ??
    null;
  if (Array.isArray(raw)) {
    const first = raw.find(
      (img) => typeof img === "string" && img.trim().length > 0,
    );
    return first || "/imagen-no-encontrada.png";
  }
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  return "/imagen-no-encontrada.png";
}

function highlightSpecKeywords(name: string): ReactNode[] {
  const text = truncateName(name);
  const re =
    /(lp-?\s*ddr\s*\d+|ddr\s*\d+(?:\s*[-/]\s*\d+)?|pc\s*[45](?:\s*[-_]?\s*\d+)?|so-?\s*dimm|sodimm|\budimm\b|\bdimm\b|\d{3}\s*-?\s*pin)/gi;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(
        <span key={`t-${key++}`}>{text.slice(last, match.index)}</span>,
      );
    }
    nodes.push(
      <mark
        key={`h-${key++}`}
        style={{
          borderRadius: 3,
          padding: "0 4px",
          margin: "0 1px",
          fontWeight: 600,
          fontStyle: "normal",
          background: "color-mix(in srgb, var(--app-brand) 14%, transparent)",
          color: "var(--app-brand, #9f2d3a)",
        }}
      >
        {match[0].replace(/\s+/g, " ").trim()}
      </mark>,
    );
    last = match.index + match[0].length;
  }

  if (last < text.length) {
    nodes.push(<span key={`t-${key++}`}>{text.slice(last)}</span>);
  }

  return nodes.length ? nodes : [text];
}

function Chip({
  label,
  tone = "danger",
}: {
  label: string;
  tone?: "danger" | "soft" | "dark";
}) {
  const palette: CSSProperties =
    tone === "danger"
      ? {
          background: "var(--app-brand)",
          color: "#fff",
          border: "1px solid transparent",
        }
      : tone === "dark"
        ? {
            background: "var(--app-text)",
            color: "var(--app-surface)",
            border: "1px solid transparent",
          }
        : {
            background: "var(--app-brand-soft)",
            color: "var(--app-brand, #9f2d3a)",
            border: "1px solid color-mix(in srgb, var(--app-brand) 22%, transparent)",
          };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        borderRadius: 6,
        padding: "3px 7px",
        fontSize: "0.68rem",
        fontWeight: 700,
        letterSpacing: "0.02em",
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        ...palette,
      }}
    >
      {label}
    </span>
  );
}

function Keyword({ children }: { children: ReactNode }) {
  return (
    <strong
      style={{
        fontWeight: 600,
        color: "var(--app-brand, #9f2d3a)",
        background: "color-mix(in srgb, var(--app-brand) 8%, transparent)",
        borderRadius: 3,
        padding: "0 3px",
      }}
    >
      {children}
    </strong>
  );
}

function ProductThumb({
  product,
  alt,
}: {
  product?: ProductI | null;
  alt: string;
}) {
  const [src, setSrc] = useState(() => resolveProductImageSrc(product));

  return (
    <div
      className="ddr-compat-thumb"
      style={{
        flexShrink: 0,
        width: 64,
        height: 64,
        borderRadius: 12,
        overflow: "hidden",
        background: "var(--app-surface-muted)",
        border: "1px solid var(--app-border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setSrc("/imagen-no-encontrada.png")}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          objectPosition: "center",
          padding: 4,
          display: "block",
        }}
      />
    </div>
  );
}

function ComponentCard({
  role,
  name,
  ddr,
  form,
  product,
}: {
  role: string;
  name: string;
  ddr: string[];
  form: string[];
  product?: ProductI | null;
}) {
  const chips = [...ddr, ...form];
  return (
    <div
      className="ddr-compat-card"
      style={{
        minWidth: 0,
        borderRadius: 12,
        padding: "10px 12px",
        background: "var(--app-surface)",
        border: "1px solid var(--app-border)",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
      }}
    >
      <ProductThumb product={product} alt={name} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            marginBottom: 6,
          }}
        >
          <Chip label={role} tone="dark" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {(chips.length ? chips : ["—"]).map((item) => (
              <Chip key={item} label={item} tone="soft" />
            ))}
          </div>
        </div>
        <p
          title={name}
          style={{
            margin: 0,
            fontSize: "0.78rem",
            fontWeight: 500,
            lineHeight: 1.35,
            color: "var(--app-text)",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {highlightSpecKeywords(name)}
        </p>
      </div>
    </div>
  );
}

function ClashPair({ left, right }: { left: string; right: string }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        flexWrap: "nowrap",
      }}
    >
      <Chip label={left} tone="danger" />
      <span
        style={{
          fontSize: "0.75rem",
          fontWeight: 800,
          color: "var(--app-brand)",
          lineHeight: 1,
        }}
        aria-hidden
      >
        ≠
      </span>
      <Chip label={right} tone="danger" />
    </span>
  );
}

export default function DdrIncompatibilityBody({
  conflict,
}: {
  conflict: DdrIncompatibility;
}) {
  const showDdr = conflict.reasons?.includes("ddr") ?? true;
  const showForm = conflict.reasons?.includes("formFactor") ?? false;
  const leftDdr = conflict.motherboardDdr.join(" / ") || "—";
  const rightDdr = conflict.ramDdr.join(" / ") || "—";
  const leftForm = conflict.motherboardForm?.join(" / ") || "—";
  const rightForm = conflict.ramForm?.join(" / ") || "—";

  const motherboardProduct =
    conflict.motherboardProduct ??
    (conflict.candidateRole === "motherboard"
      ? conflict.candidateProduct
      : conflict.conflictProduct);
  const ramProduct =
    conflict.ramProduct ??
    (conflict.candidateRole === "ram"
      ? conflict.candidateProduct
      : conflict.conflictProduct);

  return (
    <div
      data-cy="ddr-incompatibility-body"
      className="ddr-compat-modal"
      style={{
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        padding: "4px 14px 8px",
        margin: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          marginBottom: 10,
          padding: "0 4px",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 36,
            height: 36,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
            marginBottom: 8,
            background: "var(--app-danger-bg)",
            border: "1px solid color-mix(in srgb, var(--app-brand) 18%, transparent)",
          }}
          aria-hidden
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 8.5v4.25M12 16.25h.01"
              stroke="var(--app-brand)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M10.29 4.86 2.82 17.14A2 2 0 0 0 4.53 20h14.94a2 2 0 0 0 1.71-2.86L13.71 4.86a2 2 0 0 0-3.42 0Z"
              stroke="var(--app-brand)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h2
          style={{
            margin: 0,
            fontSize: "1.05rem",
            fontWeight: 700,
            lineHeight: 1.2,
            color: "var(--app-text)",
          }}
        >
          Posible <span style={{ color: "var(--app-brand, #bb3d4b)" }}>incompatibilidad</span>
        </h2>
        <p
          style={{
            margin: "6px 0 0",
            padding: "0 6px",
            fontSize: "0.8rem",
            lineHeight: 1.35,
            color: "var(--app-text-muted)",
          }}
        >
          {showDdr && showForm ? (
            <>
              Choque de <Keyword>generación</Keyword> y{" "}
              <Keyword>formato</Keyword> de memoria.
            </>
          ) : showForm ? (
            <>
              El <Keyword>formato</Keyword> (
              <Keyword>DIMM / SODIMM</Keyword>) no encaja.
            </>
          ) : (
            <>
              La <Keyword>generación</Keyword> de memoria{" "}
              <Keyword>no coincide</Keyword>.
            </>
          )}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px 14px",
          borderRadius: 12,
          padding: "10px 12px",
          marginBottom: 10,
          boxSizing: "border-box",
          background: "var(--app-danger-bg)",
          border: "1px solid var(--app-brand-glow)",
        }}
      >
        {showDdr ? <ClashPair left={leftDdr} right={rightDdr} /> : null}
        {showDdr && showForm ? (
          <span
            style={{
              width: 1,
              height: 18,
              background: "color-mix(in srgb, var(--app-brand) 25%, transparent)",
            }}
            aria-hidden
          />
        ) : null}
        {showForm ? <ClashPair left={leftForm} right={rightForm} /> : null}
      </div>

      <div
        className="ddr-compat-cards"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <ComponentCard
          role="Tarjeta madre"
          name={conflict.motherboardName}
          ddr={conflict.motherboardDdr}
          form={conflict.motherboardForm ?? []}
          product={motherboardProduct}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 2px",
          }}
          aria-hidden
        >
          <span style={{ height: 1, flex: 1, background: "var(--app-border)" }} />
          <span
            style={{
              borderRadius: 999,
              padding: "2px 8px",
              fontSize: "0.6rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              background: "var(--app-text)",
              color: "var(--app-surface)",
            }}
          >
            vs
          </span>
          <span style={{ height: 1, flex: 1, background: "var(--app-border)" }} />
        </div>
        <ComponentCard
          role="Memoria RAM"
          name={conflict.ramName}
          ddr={conflict.ramDdr}
          form={conflict.ramForm ?? []}
          product={ramProduct}
        />
      </div>

      <p
        style={{
          margin: "10px 0 0",
          padding: "0 8px",
          textAlign: "center",
          fontSize: "0.8rem",
          lineHeight: 1.35,
          color: "var(--app-text-muted)",
        }}
      >
        ¿Deseas <Keyword>agregarlo</Keyword> de todos modos?
      </p>
    </div>
  );
}
