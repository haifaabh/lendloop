import Link from "next/link";
import { ToolDetail } from "@/components/tools/tool-detail";

export default async function ToolPage(props: PageProps<"/tools/[id]">) {
  const { id } = await props.params;
  return (
    <>
      <Link href="/tools" className="mb-4 inline-block text-sm font-semibold underline">
        ← Find tools
      </Link>
      <ToolDetail toolId={id} />
    </>
  );
}
