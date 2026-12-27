import { notFound } from "next/navigation";
import { Management } from "./_components/management";
import { sections, type Section } from "./_components/sections";

export default async function ManagementPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!Object.hasOwn(sections, section)) notFound();
  return <Management key={section} section={section as Section} />;
}
