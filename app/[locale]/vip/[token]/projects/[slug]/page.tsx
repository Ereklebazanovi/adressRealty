import { vipProjectMetadata, vipProjectPage } from "@/lib/vip-project-page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[locale]/vip/[token]/projects/[slug]">) {
  const { locale, token, slug } = await params;
  return vipProjectMetadata("vip", locale, token, slug);
}

export default async function Page({ params }: PageProps<"/[locale]/vip/[token]/projects/[slug]">) {
  const { locale, token, slug } = await params;
  return vipProjectPage("vip", locale, token, slug);
}
