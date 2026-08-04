"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { Document, Page, Text, View, Image } from "@react-pdf/renderer";

import { styles } from "./styles";

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    value,
  );

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const formatDate = (date: Date) => {
  const d = String(date.getDate()).padStart(2, "0");
  const m = MONTHS[date.getMonth()];
  const y = date.getFullYear();
  return `${d} de ${m} del ${y}`;
};

// ─── COMPONENT ───────────────────────────────────────────────────────────────
const CotizacionPDF = ({
  noCotizacion,
  products,
  userName,
  userEmail,
  includeAssemblyService,
}: {
  noCotizacion: string | number;
  products: ProductI[] | ProductI | null;
  userName?: string | null;
  userEmail?: string | null;
  includeAssemblyService?: boolean;
}) => {
  const now = new Date();
  const expiry = new Date(now);
  expiry.setHours(expiry.getHours() + 24);

  const productsArr: ProductI[] = products
    ? Array.isArray(products)
      ? products
      : [products]
    : [];

  const total = productsArr.reduce((acc, p) => {
    const price = Number(p?.price ?? 0);
    const qty = Number(p?.quantity ?? 1); // Defaults to 1 if missing
    return isNaN(price) || isNaN(qty) ? acc : acc + price * qty;
  }, 0);

  const totalQty = productsArr.reduce((acc, p) => {
    const qty = Number(p?.quantity ?? 1); // Defaults to 1 if missing
    return isNaN(qty) ? acc : acc + qty;
  }, 0);

  const renderRow = (product: ProductI, index: number) => {
    let caracteristicas: { prop: string; value: string }[] = [];
    try {
      if (Array.isArray(product.caracteristicas)) {
        caracteristicas = [...product.caracteristicas];
      } else if (typeof product.caracteristicas === "string") {
        caracteristicas = JSON.parse(product.caracteristicas || "[]");
      }
    } catch {
      /* noop */
    }

    let foundUpc = String(product.upc || "");
    const filteredCaracteristicas = caracteristicas.filter(car => {
      if (car.prop.toUpperCase() === "UPC") {
        if (!foundUpc) foundUpc = String(car.value || "");
        return false; // Remove it from the list so we can unshift it cleanly later
      }
      return true;
    });

    if (foundUpc) {
      filteredCaracteristicas.unshift({ prop: "UPC", value: foundUpc });
    }

    const qty = Number(product.quantity ?? 1);
    const price = Number(product.price ?? 0);
    const subtotal = qty * price;
    const isLast = index === productsArr.length - 1;

    return (
      <View
        key={product.idProduct}
        style={styles.tableRow}
        wrap={false}
      // wrap={true}
      // minPresenceAhead={isLast ? 180 : 20}
      >
        <Text style={styles.tdQty}>{qty}</Text>

        <View style={styles.tdDesc}>
          <Text style={styles.productName}>{product.name}</Text>

          {product.description ? (
            <Text style={styles.productDesc}>{product.description}</Text>
          ) : null}
          {filteredCaracteristicas.slice(0, 4).map((car, i) => (
            <Text key={i} style={styles.productProp}>
              <Text style={styles.productPropBold}>{car.prop}: </Text>
              {car.value}
            </Text>
          ))}
        </View>

        <Text style={styles.tdUnit}>{formatCurrency(price)}</Text>
        <Text style={styles.tdTotal}>{formatCurrency(subtotal)}</Text>
      </View>
    );
  };

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        {/* ── HEADER ─────────────────────────────────────────────────── */}
        <View style={styles.header} fixed>
          <View style={styles.logoWrap}>
            <Image src="/logo.png" style={styles.logo} />
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.titleLabel}>Cotización</Text>
            <Text style={styles.headerDate}>Fecha: {formatDate(now)}</Text>
          </View>
        </View>

        {/* ✅ AGREGAR ESTE ESPACIADOR para pegar el metaRow al logo */}

        {/* ── META ROW ───────────────────────────────────────────────── */}
        <View style={styles.metaRow}>
          <View style={styles.metaBlockClient}>
            <Text style={styles.metaLabel}>Cliente</Text>
            <Text style={styles.metaValueNormal}>
              {userName
                ? `${userName}${userEmail ? `\n${userEmail}` : ""}`
                : "Venta público general"}
            </Text>
          </View>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>No. Cotización</Text>
            <Text style={styles.metaValue}>{noCotizacion}</Text>
          </View>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>Vigencia</Text>
            <Text style={styles.metaValueNormal}>{formatDate(expiry)}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* ── TABLE HEADER ───────────────────────────────────────────── */}
        <View style={styles.tableHeader} fixed>
          <Text style={styles.thQty}>Cant.</Text>
          <Text style={styles.thDesc}>Descripción</Text>
          <Text style={styles.thUnit}>P. Unitario</Text>
          <Text style={styles.thTotal}>Subtotal</Text>
        </View>

        {/* ── ROWS ───────────────────────────────────────────────────── */}
        {productsArr.map(renderRow)}

        {/* ── TOTALES Y NOTAS (Fuera del fixed para que salgan solo al final) ── */}
        <View wrap={false} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8, alignItems: "flex-end" }}>
          <View style={{ paddingBottom: 16 }}>
            <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: "#000" }}>
              TOTAL PRODUCTOS: {totalQty} Productos
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>TOTAL</Text>
              <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
            </View>
            <Text style={styles.ivaNote}>Precios incluyen I.V.A.</Text>
          </View>
        </View>

        <View style={styles.noteBox}>
          <Text style={styles.noteText}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>
              Recomendación:{" "}
            </Text>
            Para el uso correcto y garantía de su equipo se recomienda
            ampliamente contar con regulador y supresor de picos integrado.
          </Text>
        </View>

        {includeAssemblyService && (
          <View style={[styles.noteBox, { marginTop: 8, backgroundColor: "#e6f4ea", borderColor: "#1e8e3e" }]}>
            <Text style={[styles.noteText, { color: "#1e8e3e" }]}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>
                Servicio Adicional:{" "}
              </Text>
              Servicio de ensamble incluido
            </Text>
          </View>
        )}

        <View style={styles.validityBox}>
          <Text style={styles.validityText}>
            ⚠ Cotización vigente hasta el {formatDate(expiry)} o hasta agotar
            existencias.
          </Text>
        </View>

        {/* ── FOOTER (Fijo en todas las hojas) ───────────────────────── */}
        <View style={styles.bottomFooter} fixed>
          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <View style={styles.footerCol}>
                <Text style={styles.companyName}>pcinbox</Text>
                <Text style={styles.footerValue}>
                  Blvd. Juan Alonso de Torres Pte. 1917-Local 01{"\n"}
                  Unión Comunitaria de León, 37239 León, Gto.
                </Text>
              </View>

              <View style={styles.footerCol}>
                <Text style={styles.footerLabel}>CONTACTO</Text>
                <Text style={styles.footerEmail}>admon@pcinbox.com.mx</Text>
                <Text style={styles.footerValue}>
                  Tel. Oficina: 477 330 04 37{"\n"}
                  Móvil: 477 533 41 27
                </Text>
              </View>

              <View style={styles.footerColLast}>
                <Text style={styles.footerLabel}>CONDICIONES DE PAGO</Text>
                <Text style={styles.footerValue}>
                  Pago anticipado requerido
                </Text>
                <Text style={[styles.footerValue, { marginTop: 4 }]}>
                  Garantía por defecto de fábrica
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default CotizacionPDF;
