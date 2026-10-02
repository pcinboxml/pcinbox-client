import type { Metadata } from "next";
import { buildHomeShareMetadata } from "@/app/lib/homeShareMetadata";

export const metadata: Metadata = buildHomeShareMetadata("/principal");

export default function PrincipalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
