import { dispatch } from "@/server/http";
import "@/server/routes/auth";
import "@/server/routes/people";
import "@/server/routes/projects";
import "@/server/routes/issues";
import "@/server/routes/planning";
import "@/server/routes/insights";
import "@/server/routes/github";

const handler = async (req: Request, { params }: { params: Promise<{ path: string[] }> }) => dispatch(req, (await params).path);

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
