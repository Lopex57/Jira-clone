import { dispatch } from "@/server/http";
import "@/server/routes/auth";

const handler = async (req: Request, { params }: { params: Promise<{ path: string[] }> }) => dispatch(req, (await params).path);

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
