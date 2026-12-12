import { randomUUID } from 'node:crypto';
// Never run a destructive integration suite against a supplied database name.
export function isolatedDatabase() {
    const uri = new URL(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018/devrecap_test');
    if (
        uri.protocol !== 'mongodb:' ||
        !['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname) ||
        !uri.pathname.includes('test')
    )
        throw Error('Supply an isolated local test URI');
    uri.pathname = '/devrecap_test_' + randomUUID().replaceAll('-', '');
    return uri.toString();
}
