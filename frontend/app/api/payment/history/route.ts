import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Transaction from '@/models/Transaction';
import { getUserIdFromRequest } from '@/lib/verifyFirebaseToken';

export async function GET(req: NextRequest) {
    try {
        // 1. Authenticate User
        const userId = await getUserIdFromRequest(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized: Invalid Token' }, { status: 401 });
        }

        // 2. Connect DB & Fetch
        await connectToDatabase();

        const transactions = await Transaction.find({ userId })
            .sort({ createdAt: -1 })
            .select('amount status createdAt razorpayOrderId provider year githubUsername')
            .lean();

        return NextResponse.json({ transactions });

    } catch (error: any) {
        console.error('History API Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
