import { ToolForm } from "@/components/tools/tool-form";
import { PageHeader } from "@/components/ui/page-header";

export default function ListToolPage() {
  return (
    <>
      <PageHeader title="List a tool" />
      <ToolForm />
    </>
  );
}
