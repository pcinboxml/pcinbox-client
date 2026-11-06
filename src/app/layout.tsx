import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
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

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  ...buildHomeShareMetadata("/"),
  applicationName: "PCInbox",
  appleWebApp: {
    capable: true,
    title: "PCInbox",
    statusBarStyle: "default",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#bb3d4b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      data-bs-theme="light"
      className={dmSans.variable}
    >
      <body className={dmSans.className}>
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
