import { SubmissionReview } from "./_components/submission-review";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  return <SubmissionReview id={(await params).id} />;
}
