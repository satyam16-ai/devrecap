import 'server-only';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, validSession } from './access';

// True when this request carries a valid admin unlock cookie for this account
export async function unlocked(uid: string) {
    return validSession((await cookies()).get(ADMIN_COOKIE)?.value, uid);
}
