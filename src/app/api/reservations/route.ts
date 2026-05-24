import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { redis } from '@/lib/redis';
import { z } from 'zod';

const reserveSchema = z.object({
  productId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  quantity: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { productId, warehouseId, quantity } = reserveSchema.parse(body);

    // 1. Acquire Redis Lock to reduce contention
    const lockKey = `stock:lock:${productId}:${warehouseId}`;
    const lockValue = crypto.randomUUID();
    // lock valid for 5 seconds
    const acquired = await redis.set(lockKey, lockValue, { nx: true, ex: 5 });

    if (!acquired) {
      // If we couldn't get the Redis lock, assume it's currently heavily contended
      // We could retry, but for this exercise we return 409 immediately
      return NextResponse.json(
        { error: 'High contention, try again' },
        { status: 409 }
      );
    }

    try {
      // 2. Database transaction is the source of truth
      const reservation = await prisma.$transaction(async (tx) => {
        // Lock stock row to prevent race conditions during transaction
        // SELECT FOR UPDATE equivalent using Prisma's row level locking (if supported)
        // Note: For explicit row level locks in Prisma on Postgres, we must use raw SQL.
        
        const stocks = await tx.$queryRaw<{ id: string; totalUnits: number; reservedUnits: number }[]>`
          SELECT id, "totalUnits", "reservedUnits" 
          FROM "Stock" 
          WHERE "productId" = ${productId} AND "warehouseId" = ${warehouseId}
          FOR UPDATE
        `;

        if (stocks.length === 0) {
          throw new Error('Stock not found');
        }

        const stock = stocks[0];
        const availableStock = stock.totalUnits - stock.reservedUnits;

        // 3. Check if available stock >= quantity
        if (availableStock < quantity) {
          throw new Error('Not enough stock available');
        }

        // 4. Increment reservedUnits
        await tx.stock.update({
          where: { id: stock.id },
          data: {
            reservedUnits: { increment: quantity },
          },
        });

        // 5. Create reservation
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + 10); // expires in 10 minutes

        return await tx.reservation.create({
          data: {
            productId,
            warehouseId,
            quantity,
            status: 'PENDING',
            expiresAt,
          },
        });
      });

      return NextResponse.json(reservation, { status: 201 });

    } catch (error: any) {
      if (error.message === 'Not enough stock available') {
        // Return HTTP 409 if stock unavailable
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      throw error;
    } finally {
      // 6. Release Redis Lock
      // Only release if the lock value matches what we set (to prevent deleting someone else's lock)
      const currentLock = await redis.get(lockKey);
      if (currentLock === lockValue) {
        await redis.del(lockKey);
      }
    }
  } catch (error) {
    console.error('Reservation error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
