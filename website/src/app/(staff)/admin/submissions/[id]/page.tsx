import { staffAccount } from "@/api/backend";
import { notFound } from "next/navigation";
import { SubmissionReview } from "./_components/submission-review";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await staffAccount();
  if (!account?.permissions.includes("routes.review")) notFound();
  return (
    <SubmissionReview
      canDelete={account.permissions.includes("records.delete")}
      id={(await params).id}
    />
  );
}
