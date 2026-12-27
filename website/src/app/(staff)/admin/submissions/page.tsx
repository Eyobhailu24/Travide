import { Suspense } from "react";

import { SubmissionQueue } from "./_components/submission-queue";
import { Skeleton } from "./_components/ui/skeleton";

export default function SubmissionsPage() {
  return <Suspense fallback={<Skeleton className="h-40" />}><SubmissionQueue /></Suspense>;
}
