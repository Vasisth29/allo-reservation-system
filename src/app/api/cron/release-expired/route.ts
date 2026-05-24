import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    // Vercel Cron will hit this endpoint periodically (e.g. every minute)
    // You can secure this by checking the Authorization header with a CRON_SECRET

    const now = new Date();

    // Find all expired pending reservations
    const expiredReservations = await prisma.reservation.findMany({
      where: {
        status: 'PENDING',
        expiresAt: {
          lt: now,
        },
      },
    });

    if (expiredReservations.length === 0) {
      return NextResponse.json({ message: 'No expired reservations found' });
    }

    let releasedCount = 0;

    // Process each expired reservation
    for (const reservation of expiredReservations) {
      try {
        await prisma.$transaction(async (tx) => {
          // Re-fetch reservation inside transaction to ensure it's still PENDING
          const currentRes = await tx.reservation.findUnique({
            where: { id: reservation.id },
          });

          if (currentRes?.status !== 'PENDING') {
            return; // Skip if already processed
          }

          // Find the stock
          const stock = await tx.stock.findUnique({
            where: {
              productId_warehouseId: {
                productId: reservation.productId,
                warehouseId: reservation.warehouseId,
              },
            },
          });

          if (stock) {
            // Decrement reservedUnits
            await tx.stock.update({
              where: { id: stock.id },
              data: {
                reservedUnits: { decrement: reservation.quantity },
              },
            });
          }

          // Mark reservation RELEASED
          await tx.reservation.update({
            where: { id: reservation.id },
            data: { status: 'RELEASED' },
          });
        });

        releasedCount++;
      } catch (err) {
        console.error(`Failed to release reservation ${reservation.id}:`, err);
      }
    }

    return NextResponse.json({ message: `Released ${releasedCount} expired reservations` });
  } catch (error) {
    console.error('Cron error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
