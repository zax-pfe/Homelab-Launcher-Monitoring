import { readUploadedIcon } from "@/lib/catalog-store";

/** Serves the icons uploaded from the "Add or Remove Programs" dialog (stored in DATA_DIR). */
export async function GET(_request: Request, context: RouteContext<"/api/icons/[file]">) {
  const { file } = await context.params;
  const icon = await readUploadedIcon(file);
  if (!icon) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(icon.data), {
    headers: {
      "Content-Type": icon.type,
      // File names are random and never reused: cache forever.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
