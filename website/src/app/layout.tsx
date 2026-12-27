import type { Metadata } from "next";
import { SiteProvider } from "./_components/site-provider";
import "./globals.css";

export const metadata: Metadata = { title: "Travide", description: "Find minibus taxis and buses in Addis Ababa." };
const initializeTheme = "try{var m=localStorage.getItem('travide.theme');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch{}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
  </head><body><SiteProvider>{children}</SiteProvider></body></html>;
}
