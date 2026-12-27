import { redirect } from "next/navigation";

import { staffAccount } from "@/api/backend";
import { ThemeControl } from "@/app/_components/theme-control";
import { SignInForm } from "./_components/sign-in-form";
import { SignInProvider } from "./_components/sign-in-provider";

export default async function SignInPage() {
  if (await staffAccount().catch(() => null)) redirect("/admin/submissions");
  return <main className="grid min-h-screen grid-rows-[auto_1fr] px-5">
    <div className="justify-self-end py-4"><ThemeControl /></div>
    <div className="grid place-items-center pb-16"><SignInProvider><SignInForm /></SignInProvider></div>
  </main>;
}
