import { ProjectDetail } from "@/components/ProjectDetail";
import { ProjectPreview } from "@/components/ProjectPreview";

export default async function PreviewPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: raw, slug } = await params;
  const lang = raw === "en" ? "en" : "ko";
  return (
    <ProjectPreview lang={lang}>
      <ProjectDetail lang={lang} slug={slug} modal />
    </ProjectPreview>
  );
}
