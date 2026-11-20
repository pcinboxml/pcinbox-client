import styles from "./[nivel]/pc-build.module.css";

type NoticeKind = "price" | "stock" | "removed" | "compat" | "notice";

type Delta = { before: number; after: number };

/** Lo que le pasó a una pieza elegida: cada campo solo existe si cambió. */
export type BuilderChange = {
  step: string;
  name: string;
  branch: string;
  image?: string;
  /** Descripción corta del producto (p. ej. fuera de catálogo). */
  description?: string;
  price?: Delta;
  stock?: Delta;
  quantity?: Delta;
  removed?: string;
  /** Se quitó por chocar con otra pieza, no por precio o stock. */
  compat?: boolean;
  /** Otras bodegas con existencia, solo cuando la elegida ya no alcanza. */
  others?: { branch: string; stock: number }[];
  /** Precio y cantidad que tenía la pieza; sirve para calcular cuánto cambia el costo. */
  cost?: { price: number; quantity: number };
};

export type BuilderNote = string | BuilderChange;

type NoticeItem = {
  kind: NoticeKind;
  kindLabel: string;
  title: string;
  detail: string;
};

const KIND_LABEL: Record<NoticeKind, string> = {
  price: "Precio",
  stock: "Stock",
  removed: "Se quitó",
  compat: "Compatibilidad",
  notice: "Aviso",
};

function parseNotice(raw: string): NoticeItem {
  const text = raw.replace(/\s+/g, " ").trim();
  const labeled = text.match(/^([^:]{2,48}):\s+(.+)$/);
  const title = labeled?.[1]?.trim() || "Aviso";
  const detail = (labeled?.[2] ?? text).trim();
  const folded = text.toLowerCase();

  const kind: NoticeKind = /stock|bodega|cantidad|existencia/.test(folded)
    ? "stock"
    : /se quit[oó]|ya no est[aá]|no est[aá] disponible|no est[aá] en el cat[aá]logo|sin productos|no hay productos/.test(
          folded,
        )
      ? "removed"
      : /no se pueden|incompat|socket|intel|amd|radiador|watts|\bmm\b/.test(folded)
        ? "compat"
        : "notice";
  return { kind, kindLabel: KIND_LABEL[kind], title, detail };
}

function changeKind(change: BuilderChange): NoticeKind {
  if (change.compat) return "compat";
  if (change.removed) return "removed";
  if (change.quantity) return "stock";
  return change.price ? "price" : "stock";
}

function pzas(value: number) {
  return `${value} ${value === 1 ? "pza." : "pzas."}`;
}

function DeltaRow({
  label,
  delta,
  format,
  lowerIsGood,
}: {
  label: string;
  delta: Delta;
  format: (value: number) => string;
  lowerIsGood?: boolean;
}) {
  const up = delta.after > delta.before;
  const good = lowerIsGood ? !up : up;
  return (
    <div className={styles.noticeDelta}>
      <span className={styles.noticeDeltaLabel}>{label}</span>
      <s className={styles.noticeBefore}>{format(delta.before)}</s>
      <span aria-hidden>→</span>
      <strong className={good ? styles.noticeGood : styles.noticeBad}>
        {format(delta.after)}
      </strong>
    </div>
  );
}

function ChangeCard({
  change,
  formatCurrency,
}: {
  change: BuilderChange;
  formatCurrency: (value: number) => string;
}) {
  const kind = changeKind(change);
  return (
    <li className={styles.noticeItem} data-kind={kind}>
      {change.image ? <PieceThumb src={change.image} /> : null}
      <div className={styles.noticeBody}>
        <span className={styles.noticeKind}>
          {change.step}
          {kind === "compat" ? " · Compatibilidad" : ""}
        </span>
        <strong>{change.name}</strong>
        {change.branch ? <span className={styles.noticeBranch}>{change.branch}</span> : null}
        {change.description ? (
          <span className={styles.noticeDetail}>{change.description}</span>
        ) : null}
        {change.price ? (
          <DeltaRow
            label="Precio"
            delta={change.price}
            format={formatCurrency}
            lowerIsGood
          />
        ) : null}
        {change.stock && change.stock.before !== change.stock.after ? (
          <DeltaRow label="Stock en la bodega" delta={change.stock} format={pzas} />
        ) : change.stock ? (
          <div className={styles.noticeDelta}>
            <span className={styles.noticeDeltaLabel}>Disponible en la bodega</span>
            <strong className={styles.noticeStockNow}>{pzas(change.stock.after)}</strong>
          </div>
        ) : null}
        {change.quantity ? (
          <DeltaRow label="Cantidad en tu PC" delta={change.quantity} format={pzas} />
        ) : null}
        {change.removed ? <span className={styles.noticeReason}>{change.removed}</span> : null}
        {change.others ? (
          <div className={styles.noticeDelta}>
            <span className={styles.noticeDeltaLabel}>Otras bodegas</span>
            <span className={styles.noticeOthers}>
              {change.others.length
                ? change.others.map((row) => `${row.branch}: ${pzas(row.stock)}`).join(" · ")
                : "Ninguna tiene existencia"}
            </span>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function PieceThumb({ src }: { src: string }) {
  return (
    <span className={styles.noticeThumb}>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = "/imagen-no-encontrada.png";
        }}
      />
    </span>
  );
}

/** Pieza que el usuario intenta elegir; se muestra arriba de la lista. */
export type BuilderPick = {
  label: string;
  step: string;
  name: string;
  image: string;
  reason?: string;
};

/** Lo que cambia el costo de la PC por estas piezas; `null` si no hay datos suficientes. */
function costShift(notes: BuilderNote[]): number | null {
  let shift = 0;
  let known = false;
  for (const note of notes) {
    if (typeof note === "string" || !note.cost) continue;
    const before = note.cost.price * note.cost.quantity;
    const after = note.removed
      ? 0
      : (note.price?.after ?? note.cost.price) * (note.quantity?.after ?? note.cost.quantity);
    shift += after - before;
    known = true;
  }
  return known && Math.abs(shift) >= 0.01 ? shift : null;
}

export default function BuilderNotice({
  notes,
  formatCurrency,
  lead,
  pick,
  listLabel,
}: {
  notes: BuilderNote[];
  formatCurrency: (value: number) => string;
  lead?: string;
  pick?: BuilderPick;
  listLabel?: string;
}) {
  const count = notes.length;
  const shift = costShift(notes);
  return (
    <div className={styles.notice}>
      <p className={styles.noticeLead}>
        {lead ?? (count === 1 ? "Hay 1 cambio en tu PC." : `Hay ${count} cambios en tu PC.`)}
      </p>
      {pick ? (
        <div className={styles.noticePick}>
          <PieceThumb src={pick.image} />
          <div className={styles.noticeBody}>
            <span className={styles.noticeKind}>
              {pick.label} · {pick.step}
            </span>
            <strong>{pick.name}</strong>
            {pick.reason ? <span className={styles.noticeReason}>{pick.reason}</span> : null}
          </div>
        </div>
      ) : null}
      {listLabel && count ? <p className={styles.noticeListLabel}>{listLabel}</p> : null}
      {shift != null ? (
        <p className={styles.noticeTotal}>
          El costo de tu PC {shift > 0 ? "sube" : "baja"}{" "}
          <strong className={shift > 0 ? styles.noticeBad : styles.noticeGood}>
            {shift > 0 ? "+" : "−"}
            {formatCurrency(Math.abs(shift))}
          </strong>
        </p>
      ) : null}
      {count ? (
        <ul className={styles.noticeList}>
          {notes.map((note, index) => {
            if (typeof note !== "string") {
              return <ChangeCard key={`change-${index}`} change={note} formatCurrency={formatCurrency} />;
            }
            const item = parseNotice(note);
            return (
              <li key={`${item.kind}-${index}`} className={styles.noticeItem} data-kind={item.kind}>
                <div className={styles.noticeBody}>
                  <span className={styles.noticeKind}>{item.kindLabel}</span>
                  {item.title !== "Aviso" ? <strong>{item.title}</strong> : null}
                  <span className={styles.noticeDetail}>{item.detail}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
