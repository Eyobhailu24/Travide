"use client";

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useSiteContent } from "../_hooks/use-site-content";
import { themeAccent } from "@/styles/theme";
const RefreshSiteContent = createContext(() => {});
export function useRefreshSiteContent() { return useContext(RefreshSiteContent); }

function PublishedAppearance({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const palette = useSiteContent().data?.appearance?.palette;
  const light = themeAccent(palette?.light_primary, false);
  const dark = themeAccent(palette?.dark_primary, true);
  const style = {
    "--light-primary": light.background, "--light-primary-foreground": light.foreground,
    "--dark-primary": dark.background, "--dark-primary-foreground": dark.foreground,
  } as CSSProperties;
  return <RefreshSiteContent.Provider value={() => { void client.invalidateQueries({ queryKey: ["site-content"] }); }}>
    <div style={style} className="site-theme min-h-dvh">{children}</div>
  </RefreshSiteContent.Provider>;
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return <QueryClientProvider client={client}><PublishedAppearance>{children}</PublishedAppearance></QueryClientProvider>;
}
