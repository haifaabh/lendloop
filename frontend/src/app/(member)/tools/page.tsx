import { FindTools } from "@/components/tools/find-tools";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default function FindToolsPage() {
  return (
    <>
      <PageHeader title="Find tools">
        <ButtonLink href="/tools/new">List a tool</ButtonLink>
      </PageHeader>
      <FindTools />
    </>
  );
}
