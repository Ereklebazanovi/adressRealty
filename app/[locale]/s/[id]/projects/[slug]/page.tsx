import { vipProjectMetadata, vipProjectPage } from "@/lib/vip-project-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/s/[id]/projects/[slug]">) {
  const { locale, id, slug } = await params;
  return vipProjectMetadata("s", locale, id, slug);
}

export default async function Page({ params }: PageProps<"/[locale]/s/[id]/projects/[slug]">) {
  const { locale, id, slug } = await params;
  return vipProjectPage("s", locale, id, slug);
}
