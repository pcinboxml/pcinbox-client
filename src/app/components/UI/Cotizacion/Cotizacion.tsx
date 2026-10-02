"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { appendImageKitTransform } from "@/app/lib/imageKit";
import { Document, Page, Text, View, Image } from "@react-pdf/renderer";

import { styles } from "./styles";

const FALLBACK_PRODUCT_IMAGE = "/imagen-no-encontrada.png";

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const formatCurrency = (value: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    value,
  );

const resolveProductImageSrc = (product: ProductI): string => {
  const raw =
    (Array.isArray(product.imageUrl) ? product.imageUrl[0] : product.imageUrl) ??
    (product as ProductI & { image_url?: string | string[] }).image_url;

  const first = Array.isArray(raw) ? raw[0] : raw;
  const url = typeof first === "string" ? first.trim() : "";
  if (!url) return FALLBACK_PRODUCT_IMAGE;

  if (url.includes("ik.imagekit.io")) {
    // Cuadrado con padding: todas ocupan el mismo lienzo aunque el producto
    // original sea más alto/ancho o tenga mucho espacio en blanco.
    // Sin pad/fondo: solo escalar al máximo dentro del cuadrado.
    let withoutTr = url;
    try {
      const parsed = new URL(url);
      parsed.searchParams.delete("tr");
      withoutTr = parsed.toString();
    } catch {
      withoutTr = url.replace(/([?&])tr=[^&]*/g, "").replace(/\?&/, "?").replace(/[?&]$/, "");
    }
    return appendImageKitTransform(
      withoutTr,
      "w-220,h-220,c-at_max,q-85,f-auto",
    );
  }
  return url;
};

const resolveShippingMethodLogoSrc = (
  method?: string | null,
): string | null => {
  const normalized = String(method ?? "").trim().toLowerCase();
  switch (normalized) {
    case "paqueteexpress":
      return "/paqueteexpress.png";
    case "estafeta":
      return "/estafeta.png";
    case "envioleon":
      return "/envio-personalizado-car.png";
    case "sucursal":
      return "/sucursal-store.png";
    case "digital":
      return "/email-delivery.png";
    default:
      return null;
  }
};

/** Costos/domicilio/seguro solo para paquetería y envío personalizado. */
const showsPhysicalShippingDetails = (method?: string | null): boolean => {
  const normalized = String(method ?? "").trim().toLowerCase();
  return (
    normalized === "paqueteexpress" ||
    normalized === "estafeta" ||
    normalized === "envioleon"
  );
};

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
const buildClientBlock = (
  userName?: string | null,
  userEmail?: string | null,
  userPhone?: string | null,
) => {
  const lines = [userName, userEmail, userPhone]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean);
  return lines.length > 0 ? lines.join("\n") : "Venta público general";
};

/** Precios machine-readable en Keywords del PDF (POS lee esto, no la DB). */
const buildQuoteLinesKeywords = (productsArr: ProductI[]): string => {
  const parts: string[] = [];
  for (const product of productsArr) {
    const id = String(product?.idProduct ?? "").trim();
    if (!id || id.length > 64) continue;
    const qty = Math.max(1, Math.round(Number(product?.quantity ?? 1) || 1));
    const priceRaw = Number(product?.price);
    if (!Number.isFinite(priceRaw) || priceRaw < 0) continue;
    const price = Math.round((priceRaw + Number.EPSILON) * 100) / 100;
    parts.push(`${id}:${qty}:${price.toFixed(2)}`);
  }
  if (!parts.length) return "";
  return `pcinbox-lines-v1|${parts.join(";")}`;
};

const CotizacionPDF = ({
  noCotizacion,
  products,
  userName,
  userEmail,
  userPhone,
  includeAssemblyService,
  deliveryBreakdown,
}: {
  noCotizacion: string | number;
  products: ProductI[] | ProductI | null;
  userName?: string | null;
  userEmail?: string | null;
  userPhone?: string | null;
  includeAssemblyService?: boolean;
  deliveryBreakdown?: {
    lines: Array<{
      groupLabel: string;
      shippingMethod?: string;
      shippingMethodLabel: string;
      shippingCost: number;
      insuranceRequired: boolean | null;
      insuranceCost: number;
      addressLabel: string | null;
    }>;
    productsSubtotal: number;
    shippingTotal: number;
    insuranceTotal: number;
    grandTotal: number;
  } | null;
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

  const linesKeywords = buildQuoteLinesKeywords(productsArr);

  const renderRow = (product: ProductI) => {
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
    const imageSrc = resolveProductImageSrc(product);

    // Fila atómica: si no cabe completa (imagen + qty + texto + precios),
    // salta entera a la siguiente hoja. Nunca parte a mitad.
    // minPresenceAhead ≈ alto mínimo de fila (imagen 56 + padding).
    return (
      <View
        key={product.idProduct}
        style={styles.tableRow}
        wrap={false}
        minPresenceAhead={72}
      >
        <View style={styles.colImg} wrap={false}>
          <View style={styles.productImageFrame} wrap={false}>
            <Image src={imageSrc} style={styles.productImage} />
          </View>
        </View>

        <View style={styles.colQty} wrap={false}>
          <View style={styles.tdQtyBadge}>
            <Text style={styles.tdQtyText}>{qty}</Text>
          </View>
        </View>

        <View style={styles.colDesc} wrap={false}>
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

        <View style={styles.colUnit} wrap={false}>
          <Text style={styles.tdUnitText}>{formatCurrency(price)}</Text>
        </View>
        <View style={styles.colTotal} wrap={false}>
          <Text style={styles.tdTotalText}>{formatCurrency(subtotal)}</Text>
        </View>
      </View>
    );
  };

  return (
    <Document
      title={`Cotización ${noCotizacion}`}
      author="PC Inbox"
      subject="pcinbox-quote-client"
      keywords={[
        "pcinbox-client-v1",
        userName
          ? `name=${String(userName).replace(/[|()\n\r]/g, " ").trim()}`
          : "",
        userEmail
          ? `email=${String(userEmail).replace(/[|()\n\r]/g, " ").trim()}`
          : "",
        userPhone
          ? `phone=${String(userPhone).replace(/[|()\n\r]/g, " ").trim()}`
          : "",
        !userName && !userEmail && !userPhone ? "public=1" : "",
        linesKeywords,
      ]
        .filter(Boolean)
        .join("|")}
    >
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
        <View style={styles.metaRow} wrap={false}>
          <View style={styles.metaBlockClient}>
            <Text style={styles.metaLabel}>Cliente</Text>
            <Text style={styles.metaValueNormal}>
              {buildClientBlock(userName, userEmail, userPhone)}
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

        <View style={styles.divider} wrap={false} />

        {/* ── TABLE HEADER ───────────────────────────────────────────── */}
        {/* minPresenceAhead: no dejar el header solo al final sin espacio para 1 fila */}
        <View style={styles.tableHeader} wrap={false} minPresenceAhead={90}>
          <View style={styles.thColImg}>
            <Text style={styles.thText}>Imagen</Text>
          </View>
          <View style={styles.thColQty}>
            <Text style={[styles.thText, styles.thTextCenter]}>Cant.</Text>
          </View>
          <View style={styles.thColDesc}>
            <Text style={styles.thText}>Descripción</Text>
          </View>
          <View style={styles.thColUnit}>
            <Text style={[styles.thText, styles.thTextRight]}>P. Unitario</Text>
          </View>
          <View style={styles.thColTotal}>
            <Text style={[styles.thText, styles.thTextRight]}>Subtotal</Text>
          </View>
        </View>
        {/* ── ROWS ───────────────────────────────────────────────────── */}
        {productsArr.map(renderRow)}

        {/* ── TOTALES ── */}
        <View style={styles.totalsSection} wrap={false} minPresenceAhead={64}>
          <View style={styles.totalsHeaderRow}>
            <Text style={styles.totalsProductCount}>
              TOTAL PRODUCTOS: {totalQty} Productos
            </Text>
            <View style={styles.totalsAmounts}>
              {deliveryBreakdown ? (
                <>
                  <View style={styles.totalRowMuted}>
                    <Text style={styles.totalLabelMuted}>Productos</Text>
                    <Text style={styles.totalValueMuted}>
                      {formatCurrency(deliveryBreakdown.productsSubtotal)}
                    </Text>
                  </View>
                  {deliveryBreakdown.shippingTotal > 0 ? (
                    <View style={styles.totalRowMuted}>
                      <Text style={styles.totalLabelMuted}>Envío</Text>
                      <Text style={styles.totalValueMuted}>
                        {formatCurrency(deliveryBreakdown.shippingTotal)}
                      </Text>
                    </View>
                  ) : null}
                  {deliveryBreakdown.insuranceTotal > 0 ? (
                    <View style={styles.totalRowMuted}>
                      <Text style={styles.totalLabelMuted}>Seguro</Text>
                      <Text style={styles.totalValueMuted}>
                        {formatCurrency(deliveryBreakdown.insuranceTotal)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>TOTAL</Text>
                    <Text style={styles.totalValue}>
                      {formatCurrency(deliveryBreakdown.grandTotal)}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>TOTAL</Text>
                  <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
                </View>
              )}
              <Text style={styles.ivaNote}>Precios incluyen I.V.A.</Text>
            </View>
          </View>
        </View>

        {deliveryBreakdown && deliveryBreakdown.lines.length > 0 ? (
          <View style={styles.deliverySection}>
            {/* Título + 1ª card: no dejar "Opciones de entrega" solo al pie */}
            <Text
              style={styles.deliveryTitle}
              wrap={false}
              minPresenceAhead={100}
            >
              Opciones de entrega
            </Text>
            {deliveryBreakdown.lines.map((line, index) => {
              const logoSrc = resolveShippingMethodLogoSrc(line.shippingMethod);
              const showShippingDetails = showsPhysicalShippingDetails(
                line.shippingMethod,
              );
              const isLast = index === deliveryBreakdown.lines.length - 1;
              const insuranceLabel =
                line.insuranceRequired === true
                  ? formatCurrency(line.insuranceCost)
                  : line.insuranceRequired === false
                    ? "No"
                    : null;

              // Card completa (método, costos, domicilio) salta de hoja entera
              return (
                <View
                  key={`${line.groupLabel}-${index}`}
                  wrap={false}
                  minPresenceAhead={100}
                  style={
                    isLast
                      ? [styles.deliveryCard, styles.deliveryCardLast]
                      : styles.deliveryCard
                  }
                >
                  <View style={styles.deliveryCardHeader} wrap={false}>
                    <Text style={styles.deliveryGroup}>{line.groupLabel}</Text>
                    {logoSrc ? (
                      <View style={styles.deliveryLogoBadge} wrap={false}>
                        <Image src={logoSrc} style={styles.deliveryLogo} />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.deliveryMethodChip} wrap={false}>
                    <Text style={styles.deliveryMethodChipText}>
                      {line.shippingMethodLabel}
                    </Text>
                  </View>

                  {showShippingDetails ? (
                    <View style={styles.deliveryDetails} wrap={false}>
                      <View style={styles.deliveryDetailBlock} wrap={false}>
                        <Text style={styles.deliveryDetailLabel}>
                          Costo de envío
                        </Text>
                        <Text style={styles.deliveryDetailValue}>
                          {formatCurrency(line.shippingCost)}
                        </Text>
                      </View>
                      {insuranceLabel != null ? (
                        <View style={styles.deliveryDetailBlock} wrap={false}>
                          <Text style={styles.deliveryDetailLabel}>Seguro</Text>
                          <Text style={styles.deliveryDetailValue}>
                            {insuranceLabel}
                          </Text>
                        </View>
                      ) : null}
                      {line.addressLabel ? (
                        <View style={styles.deliveryAddressBox} wrap={false}>
                          <Text style={styles.deliveryAddressLabel}>
                            DOMICILIO
                          </Text>
                          <Text style={styles.deliveryAddressText}>
                            {line.addressLabel}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : line.addressLabel ? (
                    <View style={styles.deliveryAddressBox} wrap={false}>
                      <Text style={styles.deliveryAddressLabel}>
                        DOMICILIO DE SUCURSAL
                      </Text>
                      <Text style={styles.deliveryAddressText}>
                        {line.addressLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.noteBox} wrap={false} minPresenceAhead={48}>
          <Text style={styles.noteText}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>
              Recomendación:{" "}
            </Text>
            Para el uso correcto y garantía de su equipo se recomienda
            ampliamente contar con regulador y supresor de picos integrado.
          </Text>
        </View>

        {includeAssemblyService && (
          <View
            style={[
              styles.noteBox,
              {
                marginTop: 8,
                backgroundColor: "#e6f4ea",
                borderLeftColor: "#1e8e3e",
              },
            ]}
            wrap={false}
            minPresenceAhead={40}
          >
            <Text style={[styles.noteText, { color: "#1e8e3e" }]}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>
                Servicio Adicional:{" "}
              </Text>
              Servicio de ensamble incluido
            </Text>
          </View>
        )}

        <View style={styles.validityBox} wrap={false} minPresenceAhead={40}>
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
