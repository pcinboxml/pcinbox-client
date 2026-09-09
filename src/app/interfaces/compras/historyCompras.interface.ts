export interface HistoryComprasI {
  idOrder: number;
  totalSales: number;
  createdAt: string;
  updatedAt: string;
  payment_method: string;
  cardLast4?: string | null;
  orderStatus?: string;
  canCancel?: boolean;
  cancelReason?: string | null;
  cancelDeadline?: string | null;
  hoursRemaining?: number | null;
  shippingTotal?: number;
  insuranceTotal?: number;
  hasTechsmartProducts?: boolean;
  techsmartOrder?: {
    folioPedido?: string | null;
    guiaPedido?: string | null;
    folioFactura?: string | null;
    status?: string | null;
    wsError?: string | null;
  } | null;
  products: {
    idSale?: number;
    idShipment: number;
    description: string;
    price: string;
    /** Importe de línea al momento de la compra (`sales.total`). */
    lineTotal?: number;
    idProduct: number;
    name: string;
    quantity: number;
    providerId?: number;
    statusShip: string;
    statusChangedAt?: string | null;
    shipping_method: string;
    status: string;
    image_url: string[];
    trackingNumber: any;
    shippingType: any;
    shippingCost?: number;
    insuranceCost?: number;
    address: {
      idAddress: number;
      userId: number;
      street: string;
      noExt: any;
      noInt: any;
      cologne: any;
      city: string;
      state: string;
      country: string;
      postalCode: any;
      phone1: any;
      phone2: any;
      createdAt: any;
      updatedAt: any;
      active: number;
    } | null;
  }[];
}
