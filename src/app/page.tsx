import { connection } from "next/server";
import Shell from "@/components/Shell/Shell";
import { listUploadedIcons, readCatalog } from "@/lib/catalog-store";

export default async function Home() {
  // The catalog can be edited from the UI: read it on every request, not at build time.
  await connection();
  const [catalog, uploadedIcons] = await Promise.all([readCatalog(), listUploadedIcons()]);
  return <Shell catalog={catalog} uploadedIcons={uploadedIcons} />;
}
