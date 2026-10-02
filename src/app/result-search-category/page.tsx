import type { Metadata } from "next";
import { Suspense } from "react";
import CategoryResultsContent from "./CategoryResultsContent";
import {
  formatCategoryDisplayName,
  getCategoryById,
  resolveCategoryShareImage,
} from "@/app/lib/getCategoryServer";
import { getCategoryUrl, getSiteUrl } from "@/app/lib/getSiteUrl";
import { truncateText } from "@/app/lib/getProductServer";
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
} from "@/app/lib/homeShareMetadata";

type Props = {
  searchParams: Promise<{
    categoryId?: string | string[];
    name?: string | string[];
  }>;
};

function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function ogImages(url: string, alt: string) {
  return [
    {
      url,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt,
    },
  ];
}

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const params = await searchParams;
  const categoryId = firstParam(params.categoryId);
  const searchName = firstParam(params.name)?.trim();

  const category = categoryId ? await getCategoryById(categoryId) : null;

  if (category) {
    const displayName = formatCategoryDisplayName(category.name);
    const title = `${displayName} | PCInbox`;
    const description = `Explora ${displayName} en PCInbox: componentes, accesorios y tecnología con envío y sucursal.`;
    const url = getCategoryUrl(category.idCategorie);
    const image = resolveCategoryShareImage(category.name);

    return {
      title: {
        absolute: title,
      },
      description,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: displayName,
        description,
        url,
        siteName: "PCInbox",
        locale: "es_MX",
        type: "website",
        images: ogImages(image, `Categoría ${displayName} — PCInbox`),
      },
      twitter: {
        card: "summary_large_image",
        title: displayName,
        description,
        images: [image],
      },
    };
  }

  if (searchName) {
    const short = truncateText(searchName, 55);
    const title = `Buscar: ${short} | PCInbox`;
    const description = `Resultados de búsqueda para “${short}” en PCInbox.`;
    const url = `${getSiteUrl()}/result-search-category?name=${encodeURIComponent(searchName)}`;
    const image = resolveCategoryShareImage(undefined);

    return {
      title: {
        absolute: title,
      },
      description,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title,
        description,
        url,
        siteName: "PCInbox",
        locale: "es_MX",
        type: "website",
        images: ogImages(image, "PCInbox"),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    };
  }

  const fallbackUrl = `${getSiteUrl()}/result-search-category`;
  const fallbackImage = resolveCategoryShareImage(undefined);

  return {
    title: "Catálogo | PCInbox",
    description: "Encuentra los mejores productos de tecnología en PCInbox.",
    openGraph: {
      title: "Catálogo | PCInbox",
      description: "Encuentra los mejores productos de tecnología en PCInbox.",
      url: fallbackUrl,
      siteName: "PCInbox",
      locale: "es_MX",
      type: "website",
      images: ogImages(fallbackImage, "PCInbox"),
    },
    twitter: {
      card: "summary_large_image",
      title: "Catálogo | PCInbox",
      description: "Encuentra los mejores productos de tecnología en PCInbox.",
      images: [fallbackImage],
    },
  };
}

const LoadingSpinner = () => {
  return <div>Cargando resultados...</div>;
};

const ResultSearchCategoryPage = () => {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <CategoryResultsContent />
    </Suspense>
  );
};

export default ResultSearchCategoryPage;
