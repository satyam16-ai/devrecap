import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Transaction from '@/models/Transaction';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';

export async function POST(req: NextRequest) {
    try {
        const userId = await getUserIdFromRequest(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { githubUsername, year } = await req.json();

        if (!githubUsername || !year) {
            return NextResponse.json({ error: 'Missing consumption details' }, { status: 400 });
        }

        await connectToDatabase();

        // Find any PAID credit that has not been used yet.
        // No username filter (avoids case-sensitivity issues) and no year filter:
        // create-order refuses a new purchase while ANY unused credit exists, so
        // filtering by year here would strand credits bought in a previous year.
        // Atomic find-and-mark, so two simultaneous requests can't both spend
        // the same credit
        const transaction = await Transaction.findOneAndUpdate(
            { userId, status: 'PAID', usedAt: { $exists: false } },
            { $set: { status: 'USED', usedAt: new Date() } },
            { sort: { createdAt: 1 }, returnDocument: 'after' }
        );

        if (!transaction) {
            return NextResponse.json({
                error: 'No active premium credit found. Please pay first.'
            }, { status: 403 });
        }

        return NextResponse.json({ success: true, txId: transaction._id });
    } catch (error: any) {
        console.error('Consume Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
