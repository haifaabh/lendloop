import { Incoming } from "@/components/loans/incoming";
import { PageHeader } from "@/components/ui/page-header";

export default function IncomingRequestsPage() {
  return (
    <>
      <PageHeader title="Incoming requests" />
      <Incoming />
    </>
  );
}
