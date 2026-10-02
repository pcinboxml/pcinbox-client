import type { Metadata } from "next";
import { ReactQueryProvider } from "./providers/ReactQueryProvider";
import { GlobalProvider } from "./services/globalContext";
import ClientLayout from "./clientLayout";
import "./globals.css";
import "bootstrap/dist/css/bootstrap.min.css";
import { Suspense } from "react";
import { buildHomeShareMetadata } from "@/app/lib/homeShareMetadata";

export const metadata: Metadata = buildHomeShareMetadata("/");

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ReactQueryProvider>
          <GlobalProvider>
            <Suspense>
              <ClientLayout>{children}</ClientLayout>
            </Suspense>
          </GlobalProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
