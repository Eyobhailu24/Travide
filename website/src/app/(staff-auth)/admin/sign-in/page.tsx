import { LanguageSelect } from "@/app/_components/language-select";
import { getServerStrings } from "@/i18n/server";
import { redirect } from "next/navigation";

import { staffAccount } from "@/api/backend";
import { ThemeControl } from "@/app/_components/theme-control";
import { SignInForm } from "./_components/sign-in-form";
import { SignInProvider } from "./_components/sign-in-provider";

export default async function SignInPage() {
  const { t: tr, locale: uiLocale } = await getServerStrings();

  if (await staffAccount().catch(() => null)) redirect("/admin/submissions");
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#1b1b1b] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <img
          src="/addis-transit.png"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20" />
        <span className="relative text-3xl font-extrabold tracking-[-.08em]">
          {tr("travide.")}
        </span>
        <div className="relative">
          <h1 className="max-w-[10ch] text-6xl font-semibold leading-[1.03] tracking-[-.06em]">
            {tr("Keep the city connected.")}
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/70">
            {tr(
              "Local knowledge. Verified routes. Better journeys for everyone.",
            )}
          </p>
        </div>
      </div>
      <div className="flex min-h-dvh flex-col px-5">
        <div className="flex self-end items-center gap-2 py-5">
          <LanguageSelect />
          <ThemeControl />
        </div>
        <div className="grid flex-1 place-items-center pb-16">
          <SignInProvider>
            <SignInForm />
          </SignInProvider>
        </div>
      </div>
    </main>
  );
}
