import type { Metadata } from "next";
import { ReactQueryProvider } from "./providers/ReactQueryProvider";
import { ThemeProvider } from "./providers/ThemeProvider";
import { MuiThemeProvider } from "./providers/MuiThemeProvider";
import { GlobalProvider } from "./services/globalContext";
import ClientLayout from "./clientLayout";
import "./globals.css";
import "bootstrap/dist/css/bootstrap.min.css";
import { Suspense } from "react";
import { buildHomeShareMetadata } from "@/app/lib/homeShareMetadata";
import { THEME_INIT_SCRIPT } from "./utils/themeStorage";

export const metadata: Metadata = buildHomeShareMetadata("/");

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning data-bs-theme="light">
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ReactQueryProvider>
          <ThemeProvider>
            <MuiThemeProvider>
              <GlobalProvider>
                <Suspense>
                  <ClientLayout>{children}</ClientLayout>
                </Suspense>
              </GlobalProvider>
            </MuiThemeProvider>
          </ThemeProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
