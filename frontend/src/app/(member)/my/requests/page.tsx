import { Suspense } from "react";
import { MyRequests } from "@/components/loans/my-requests";
import { PageHeader } from "@/components/ui/page-header";

export default function MyRequestsPage() {
  return (
    <>
      <PageHeader title="My requests" />
      <Suspense>
        <MyRequests />
      </Suspense>
    </>
  );
}
