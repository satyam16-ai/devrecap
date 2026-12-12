// Verifies a Firebase ID token through the Identity Toolkit REST API and
// returns the user's UID. Throws if the token is missing, invalid or expired.
export async function verifyFirebaseToken(token: string): Promise<string> {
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
    const uid = data?.users?.[0]?.localId;
    if (!uid) throw new Error('Invalid auth token');
    return uid;
}

// Reads "Authorization: Bearer <token>" and returns the verified UID, or null.
export async function getUserIdFromRequest(req: Request): Promise<string | null> {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return null;
    try {
        return await verifyFirebaseToken(token);
    } catch (e) {
        console.error('Auth failed:', e);
        return null;
    }
}
