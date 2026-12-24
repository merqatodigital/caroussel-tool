import { Editor } from "@/components/editor/editor";

export default async function PublicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Editor id={Number(id)} />;
}
