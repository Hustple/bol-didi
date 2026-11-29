import { capabilities } from "@/lib/server/config";

// Read at request time, so keys added to the environment take effect on restart
// without a rebuild.
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(capabilities());
}
