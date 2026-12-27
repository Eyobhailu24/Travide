import { useCallback } from "react";
import { useLocale } from "./locale-provider";
import { translate } from "./catalog";

const english = {
  to: "Where to?",
  from: "From",
  destination: "Destination",
  journey: "Find a journey",
  profile: "Profile",
  subscribe: "Subscription",
  direct: "Direct",
  transfers: "Transfers",
  fareUnknown: "Full fare unavailable",
  browse: "Browse published routes",
  sponsored: "Sponsored",
  searching: "Searching…",
  choose: "Choose a stop or address",
  originEmpty: "No published boarding point near your starting location.",
  destinationEmpty: "No published drop-off near your destination.",
  noRoute: "No verified itinerary connects these locations yet.",
  same: "Choose a different starting location or destination.",
};
const amharic: typeof english = {
  to: "ወዴት?",
  from: "መነሻ",
  destination: "መድረሻ",
  journey: "ጉዞ ፈልግ",
  profile: "መገለጫ",
  subscribe: "ደንበኝነት",
  direct: "ቀጥታ",
  transfers: "ቅያሬዎች",
  fareUnknown: "ጠቅላላ ታሪፍ አልተገኘም",
  browse: "የታተሙ መስመሮችን ይመልከቱ",
  sponsored: "ማስታወቂያ",
  searching: "በመፈለግ ላይ…",
  choose: "ፌርማታ ወይም አድራሻ ይምረጡ",
  originEmpty: "ከመነሻዎ አጠገብ የታተመ መሳፈሪያ የለም።",
  destinationEmpty: "ከመድረሻዎ አጠገብ የታተመ መውረጃ የለም።",
  noRoute: "እነዚህን ቦታዎች የሚያገናኝ የተረጋገጠ መስመር የለም።",
  same: "ሌላ መነሻ ወይም መድረሻ ይምረጡ።",
};

export function useStrings() {
  const { locale } = useLocale();
  return {
    locale,
    copy: locale === "am" ? amharic : locale === "om" ? oromo : english,
    t: useCallback(
      (key: string, params?: Record<string, string | number>) =>
        translate(locale, key, params),
      [locale],
    ),
  };
}
const oromo: typeof english = {
  to: "Eessa deemta?",
  from: "Ka’umsa",
  destination: "Iddoo itti deemtu",
  journey: "Imala barbaadi",
  profile: "Seenaa dhuunfaa",
  subscribe: "Maamilummaa",
  direct: "Kallattiin",
  transfers: "Jijjiirraa",
  fareUnknown: "Gatiin guutuun hin argamu",
  browse: "Daandiiwwan maxxanfaman ilaali",
  sponsored: "Deeggarame",
  searching: "Barbaadaa jira…",
  choose: "Dhaabbata yookaan teessoo filadhu",
  originEmpty: "Ka’umsa kee bira bakki yaabbannoo maxxanfame hin jiru.",
  destinationEmpty: "Iddoo deemtu bira bakki bu’iinsaa maxxanfame hin jiru.",
  noRoute: "Daandiin mirkanaa’e bakkeewwan kana hin walqunnamsiisu.",
  same: "Ka’umsa yookaan iddoo deemtu biraa filadhu.",
};
