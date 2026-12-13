export type SignedInUser = { uid: string; email?: string };

// Verifies a Firebase ID token through the Identity Toolkit REST API and
// returns the user's UID. Throws if the token is missing, invalid or expired.
export async function verifyFirebaseToken(token: string): Promise<string> {
    return (await lookupFirebaseUser(token)).uid;
}

// Same check, also returning the sign-in email that Google or GitHub gave us
async function lookupFirebaseUser(token: string): Promise<SignedInUser> {
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
    if (!apiKey) throw new Error('Firebase API key missing on server');

    const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: token }),
        }
    );

    if (!response.ok) throw new Error('Invalid auth token');

    const data = await response.json();
    const account = data?.users?.[0];
    const uid = account?.localId;
    if (!uid) throw new Error('Invalid auth token');
    const email = typeof account.email === 'string' && account.email.includes('@') ? account.email : undefined;
    return { uid, email };
}

// Reads "Authorization: Bearer <token>" and returns the verified UID, or null.
export async function getUserIdFromRequest(req: Request): Promise<string | null> {
    return (await getUserFromRequest(req))?.uid ?? null;
}

// Like getUserIdFromRequest, plus the account's sign-in email when it has one
export async function getUserFromRequest(req: Request): Promise<SignedInUser | null> {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return null;
    try {
        return await lookupFirebaseUser(token);
    } catch (e) {
        console.error('Auth failed:', e);
        return null;
    }
}
