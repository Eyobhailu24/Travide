import { useSession } from "../session/session-provider";

const english = { to: "Where to?", from: "From", destination: "Destination", journey: "Find a journey", profile: "Profile", subscribe: "Subscription",
  direct: "Direct", transfers: "Transfers", fareUnknown: "Full fare unavailable", browse: "Browse published routes", sponsored: "Sponsored",
  searching: "Searching…", choose: "Choose a stop or address", originEmpty: "No published boarding point near your starting location.",
  destinationEmpty: "No published drop-off near your destination.", noRoute: "No verified itinerary connects these locations yet.", same: "Choose a different starting location or destination." };
const amharic: typeof english = { to: "ወዴት?", from: "መነሻ", destination: "መድረሻ", journey: "ጉዞ ፈልግ", profile: "መገለጫ", subscribe: "ደንበኝነት",
  direct: "ቀጥታ", transfers: "ቅያሬዎች", fareUnknown: "ጠቅላላ ታሪፍ አልተገኘም", browse: "የታተሙ መስመሮችን ይመልከቱ", sponsored: "ማስታወቂያ",
  searching: "በመፈለግ ላይ…", choose: "ፌርማታ ወይም አድራሻ ይምረጡ", originEmpty: "ከመነሻዎ አጠገብ የታተመ መሳፈሪያ የለም።",
  destinationEmpty: "ከመድረሻዎ አጠገብ የታተመ መውረጃ የለም።", noRoute: "እነዚህን ቦታዎች የሚያገናኝ የተረጋገጠ መስመር የለም።", same: "ሌላ መነሻ ወይም መድረሻ ይምረጡ።" };

export function useStrings() {
  const { session } = useSession();
  return session?.account.locale === "am" ? { copy: amharic, locale: "am" as const } : { copy: english, locale: "en" as const };
}
