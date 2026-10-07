/** Estilos inline del modal carrito — evita conflictos con Bootstrap/globals */

export const cartStyles = {
  panel: {
    display: "flex",
    flexDirection: "column" as const,
    backgroundColor: "#ffffff",
    boxShadow: "0 16px 48px rgba(0, 0, 0, 0.2)",
    overflow: "hidden",
    maxHeight: "calc(100vh - 24px)",
    boxSizing: "border-box" as const,
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "16px 20px",
    borderBottom: "1px solid #e5e7eb",
    flexShrink: 0,
    backgroundColor: "#ffffff",
  },

  headerTitleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minWidth: 0,
    flex: 1,
  },

  headerTitle: {
    margin: 0,
    padding: 0,
    fontSize: "20px",
    fontWeight: 700,
    color: "#1f2937",
    lineHeight: 1.3,
  },

  headerSubtitle: {
    margin: "4px 0 0 0",
    padding: 0,
    fontSize: "13px",
    color: "#6b7280",
    lineHeight: 1.2,
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexShrink: 0,
  },

  btnEmpty: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "8px 14px",
    borderRadius: "8px",
    border: "1px solid #fecaca",
    backgroundColor: "#fff5f5",
    color: "#b91c1c",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
  },

  btnClose: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    border: "1px solid #e5e7eb",
    backgroundColor: "#ffffff",
    color: "#374151",
    cursor: "pointer",
    flexShrink: 0,
  },

  body: {
    flex: 1,
    overflowY: "auto" as const,
    padding: "16px 20px",
    minHeight: "120px",
    maxHeight: "420px",
    boxSizing: "border-box" as const,
  },

  emptyState: {
    textAlign: "center" as const,
    padding: "48px 16px",
  },

  emptyText: {
    margin: "16px 0 0 0",
    fontSize: "16px",
    color: "#6b7280",
  },

  itemsList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "14px",
  },

  itemCard: {
    display: "flex",
    flexDirection: "row" as const,
    gap: "14px",
    padding: "14px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    backgroundColor: "#f9fafb",
    boxSizing: "border-box" as const,
  },

  itemImage: {
    width: "88px",
    height: "88px",
    objectFit: "cover" as const,
    borderRadius: "8px",
    cursor: "pointer",
    flexShrink: 0,
  },

  itemImagePlaceholder: {
    width: "88px",
    height: "88px",
    borderRadius: "8px",
    backgroundColor: "#e5e7eb",
    flexShrink: 0,
  },

  itemInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column" as const,
    gap: "6px",
  },

  itemName: {
    margin: 0,
    padding: 0,
    fontSize: "13px",
    fontWeight: 600,
    color: "#1f2937",
    lineHeight: 1.45,
    overflow: "hidden",
    display: "-webkit-box",
    WebkitLineClamp: 3,
    WebkitBoxOrient: "vertical" as const,
    wordBreak: "break-word" as const,
  },

  itemMeta: {
    margin: 0,
    padding: 0,
    fontSize: "12px",
    color: "#6b7280",
    lineHeight: 1.3,
  },

  itemControlsRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginTop: "8px",
    flexWrap: "wrap" as const,
  },

  qtyControl: {
    display: "inline-flex",
    alignItems: "center",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    backgroundColor: "#ffffff",
    overflow: "hidden",
  },

  qtyBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "32px",
    height: "32px",
    padding: 0,
    border: "none",
    backgroundColor: "transparent",
    color: "#4b5563",
    cursor: "pointer",
  },

  qtyValue: {
    minWidth: "36px",
    textAlign: "center" as const,
    fontSize: "14px",
    fontWeight: 600,
    color: "#1f2937",
    padding: "0 4px",
  },

  priceRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  itemPrice: {
    margin: 0,
    padding: 0,
    fontSize: "15px",
    fontWeight: 700,
    color: "#1f2937",
    whiteSpace: "nowrap" as const,
  },

  btnRemoveItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "6px",
    border: "none",
    backgroundColor: "transparent",
    color: "#ef4444",
    cursor: "pointer",
  },

  footer: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "16px",
    padding: "16px 20px 20px",
    borderTop: "1px solid #e5e7eb",
    backgroundColor: "#f9fafb",
    flexShrink: 0,
    boxSizing: "border-box" as const,
  },

  subtotalRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    paddingBottom: "14px",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "18px",
    fontWeight: 700,
    color: "var(--app-brand)",
  },

  footerActions: {
    display: "flex",
    flexDirection: "row" as const,
    gap: "12px",
    width: "100%",
  },

  btnSecondary: {
    flex: 1,
    padding: "12px 16px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    backgroundColor: "#ffffff",
    color: "#374151",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "center" as const,
    lineHeight: 1.3,
  },

  btnPrimary: {
    flex: 1,
    padding: "12px 16px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "var(--app-brand)",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "center" as const,
    lineHeight: 1.3,
  },
} as const;
