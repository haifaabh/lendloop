import { MyListings } from "@/components/tools/my-listings";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default function MyListingsPage() {
  return (
    <>
      <PageHeader title="My listings">
        <ButtonLink href="/tools/new">List a tool</ButtonLink>
      </PageHeader>
      <MyListings />
    </>
  );
}
