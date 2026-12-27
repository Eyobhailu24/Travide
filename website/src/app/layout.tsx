import { LocaleProvider } from "@/i18n/locale-provider";
import { getServerStrings } from "@/i18n/server";
import type { Metadata } from "next";
import { SiteProvider } from "./_components/site-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Travide",
  description: "Find minibus taxis and buses in Addis Ababa.",
};
const initializeTheme =
  "try{var m=localStorage.getItem('travide.theme');document.documentElement.dataset.theme=m==='light'||m==='dark'?m:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale } = await getServerStrings();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
      </head>
      <body>
        <LocaleProvider initialLocale={locale}>
          <SiteProvider>{children}</SiteProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
