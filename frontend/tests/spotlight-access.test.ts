import { vi, it, expect, afterEach } from 'vitest';
import { GET, POST } from '@/app/api/spotlight/route';
import { POST as settle } from '@/app/api/spotlight/settle/route';
vi.mock('@/lib/verifyFirebaseToken', () => ({
    getUserIdFromRequest: async (req: Request) => req.headers.get('x-test-user'),
    getUserFromRequest: async (req: Request) => {
        const uid = req.headers.get('x-test-user');
        return uid ? { uid, email: uid + '@example.com' } : null;
    },
}));
vi.mock('@/lib/mongodb', () => ({
    default: async () => {
        throw Error('Authorization must happen before database access');
    },
}));
afterEach(() => vi.unstubAllEnvs());
it('blocks unauthenticated and non-admin access before fetching the ledger', async () => {
    vi.stubEnv('SPOTLIGHT_ADMIN_UIDS', 'admin');
    const path = 'http://localhost/api/spotlight?view=admin';
    expect((await GET(new Request(path))).status).toBe(401);
    expect((await GET(new Request(path, { headers: { 'x-test-user': 'not-admin' } }))).status).toBe(403);
    expect((await POST(new Request(path, { method: 'POST' }))).status).toBe(401);
});
it('rejects bids with missing promotion consent', async () => {
    const req = new Request('http://localhost/api/spotlight', {
        method: 'POST',
        headers: { 'x-test-user': 'a' },
        body: JSON.stringify({ action: 'bid', position: 1, amount: 9900, card: 'card', round: 'test-1', consent: false }),
    });
    expect((await POST(req)).status).toBe(400);
});
it('keeps scheduled settlement private and fails closed when disabled', async () => {
    vi.stubEnv('SPOTLIGHT_MODE', 'off');
    vi.stubEnv('SPOTLIGHT_JOB_SECRET', 'test-only');
    const path = 'http://localhost/api/spotlight/settle';
    expect((await settle(new Request(path, { method: 'POST' }))).status).toBe(403);
    expect((await settle(new Request(path, { method: 'POST', headers: { authorization: 'Bearer test-only' } }))).status).toBe(
        200,
    );
});
