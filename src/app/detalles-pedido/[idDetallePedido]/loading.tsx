export default function Loading() {
  return (
    <section
      style={{
        minHeight: "calc(100vh - 120px)",
        padding: "28px clamp(16px, 3.5vw, 40px) 48px",
        background:
          "linear-gradient(180deg, #fafbfc 0%, #f4f5f7 100%)",
      }}
      aria-busy="true"
      aria-label="Cargando detalles del pedido"
    >
      <div style={{ width: "min(1120px, 100%)", margin: "0 auto" }}>
        <div
          style={{
            height: 44,
            width: 140,
            borderRadius: 12,
            background: "#ececec",
            marginBottom: 22,
            animation: "pulse 1.4s ease-in-out infinite",
          }}
        />
        <div
          style={{
            height: 220,
            borderRadius: 20,
            background: "var(--app-surface)",
            border: "1px solid #e8eaed",
            marginBottom: 22,
            boxShadow: "0 8px 28px rgba(23,23,23,0.06)",
          }}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1.7fr) minmax(0,0.85fr)",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                height: 180,
                borderRadius: 20,
                background: "var(--app-surface)",
                border: "1px solid #e8eaed",
              }}
            />
            <div
              style={{
                height: 280,
                borderRadius: 20,
                background: "var(--app-surface)",
                border: "1px solid #e8eaed",
              }}
            />
          </div>
          <div
            style={{
              height: 320,
              borderRadius: 20,
              background: "var(--app-surface)",
              border: "1px solid #e8eaed",
            }}
          />
        </div>
      </div>
    </section>
  );
}
