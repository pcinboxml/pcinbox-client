import styles from "./[nivel]/pc-build.module.css";

type NoticeKind = "price" | "stock" | "removed" | "compat" | "notice";

type NoticeItem = {
  kind: NoticeKind;
  kindLabel: string;
  title: string;
  detail: string;
};

function parseNotice(raw: string): NoticeItem {
  const text = raw.replace(/\s+/g, " ").trim();
  const price = text.match(/^Precio de (.+):\s*(\$[\d,.]+)$/i);
  if (price) {
    return {
      kind: "price",
      kindLabel: "Precio",
      title: price[1],
      detail: `Quedó en ${price[2]}`,
    };
  }

  const labeled = text.match(/^([^:]{2,48}):\s+(.+)$/);
  const title = labeled?.[1]?.trim() || "Aviso";
  const detail = (labeled?.[2] ?? text).trim();
  const folded = text.toLowerCase();

  if (/stock|bodega|cantidad|existencia/.test(folded)) {
    return { kind: "stock", kindLabel: "Stock", title, detail };
  }
  if (/se quit[oó]|ya no est[aá]|no est[aá] disponible/.test(folded)) {
    return { kind: "removed", kindLabel: "Se quitó", title, detail };
  }
  if (/no se pueden|incompat|socket|intel|amd|radiador|watts|\bmm\b/.test(folded)) {
    return { kind: "compat", kindLabel: "Compatibilidad", title, detail };
  }
  return { kind: "notice", kindLabel: "Aviso", title, detail };
}

export default function BuilderNotice({ notes }: { notes: string[] }) {
  const items = notes.map(parseNotice).filter((item) => item.detail || item.title);
  const count = items.length;
  return (
    <div className={styles.notice}>
      <p className={styles.noticeLead}>
        {count === 1 ? "Hay 1 cambio en tu PC." : `Hay ${count} cambios en tu PC.`}
      </p>
      <ul className={styles.noticeList}>
        {items.map((item, index) => (
          <li key={`${item.kind}-${index}`} className={styles.noticeItem} data-kind={item.kind}>
            <span className={styles.noticeKind}>{item.kindLabel}</span>
            {item.title !== "Aviso" ? <strong>{item.title}</strong> : null}
            <span>{item.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
