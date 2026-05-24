import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const reservation = await prisma.reservation.findUnique({
      where: { id },
    });

    if (!reservation) {
      return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    }

    if (reservation.status !== 'PENDING') {
      return NextResponse.json(
        { error: `Reservation is already ${reservation.status}` },
        { status: 400 }
      );
    }

    // Check if expired
    if (new Date() > reservation.expiresAt) {
      return NextResponse.json({ error: 'Reservation expired' }, { status: 410 });
    }

    // Process confirmation in a transaction
    await prisma.$transaction(async (tx) => {
      // Find the stock
      const stock = await tx.stock.findUnique({
        where: {
          productId_warehouseId: {
            productId: reservation.productId,
            warehouseId: reservation.warehouseId,
          },
        },
      });

      if (!stock) {
        throw new Error('Stock not found');
      }

      // Decrement reservedUnits and totalUnits
      await tx.stock.update({
        where: { id: stock.id },
        data: {
          reservedUnits: { decrement: reservation.quantity },
          totalUnits: { decrement: reservation.quantity },
        },
      });

      // Mark reservation as CONFIRMED
      await tx.reservation.update({
        where: { id },
        data: { status: 'CONFIRMED' },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Confirmation error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
