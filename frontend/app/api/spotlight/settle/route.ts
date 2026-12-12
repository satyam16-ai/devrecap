import connect from '@/lib/mongodb';
import { settle, mode } from '@/lib/spotlight/service';
export async function POST(req: Request) {
    const secret = process.env.SPOTLIGHT_JOB_SECRET;
    if (!secret || req.headers.get('authorization') !== 'Bearer ' + secret) return new Response(null, { status: 403 });
    if (mode() !== 'off') {
        await connect();
        await settle();
    }
    return Response.json({ ok: true });
}
