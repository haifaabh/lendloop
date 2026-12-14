import { EditTool } from "@/components/tools/edit-tool";
import { PageHeader } from "@/components/ui/page-header";

export default async function EditToolPage(props: PageProps<"/my/listings/[id]/edit">) {
  const { id } = await props.params;
  return (
    <>
      <PageHeader title="Edit listing" />
      <EditTool toolId={id} />
    </>
  );
}
