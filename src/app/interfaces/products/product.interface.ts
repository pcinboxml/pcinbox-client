export default interface ProductI {
  categoryId: string;
  createdAt: string;
  description: string;
  idProduct: string;
  idProductExt?: any;
  imageUrl: any;
  name: string;
  price: string;
  providerId: string;
  stock: number;
  quantity: number;
  active?: number;
  licenseType?: "windows" | "antivirus" | "office" | null;
  lineTotal?: number;
  rating: number;
  sku: string;
  caracteristicas?: any;
  /** Texto opcional "Conoce más" (Dicotech). */
  conoceMas?: string | null;
  upc?: any;
  width?: any;
  height?: any;
  largo?: any;
  isPc: any;
  isPC: any;
  warrantyMonths?: number | null;
  warrantyMode?: string | null;
  product_stock?: {
    idProductStock: number;
    branchId: number;
    productId: number;
    stock: number;
    branches?: {
      city: string | null;
      idBranche: number;
      name: string;
      providerId: number;
    };
  }[];
  reviews: {
    idReview: string;
    productId: string;
    rating: number;
    title: string;
    description: string;
    date: any;
    reviewerName: string;
  }[];
  storeId?: number;
  reviewsCount?: number;
  averageRating?: number;
  starCounts?: Record<string, number>;
  starPercentages?: {
    id: number;
    rating: number;
    count: number;
    percentage: number;
  }[];
}
