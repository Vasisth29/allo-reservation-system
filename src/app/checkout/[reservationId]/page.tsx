'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';

type Reservation = {
  id: string;
  quantity: number;
  status: string;
  expiresAt: string;
  product: { name: string };
  warehouse: { name: string };
};

export default function CheckoutPage({ params }: { params: Promise<{ reservationId: string }> }) {
  const resolvedParams = use(params);
  const { reservationId } = resolvedParams;
  
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch(`/api/reservations/${reservationId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setReservation(data);
      })
      .catch((err) => {
        console.error(err);
        setError('Failed to load reservation');
      });
  }, [reservationId]);

  useEffect(() => {
    if (!reservation) return;

    if (reservation.status !== 'PENDING') {
      return;
    }

    const expiryTime = new Date(reservation.expiresAt).getTime();

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const difference = Math.floor((expiryTime - now) / 1000);

      if (difference <= 0) {
        clearInterval(interval);
        setTimeLeft(0);
        setExpired(true);
      } else {
        setTimeLeft(difference);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [reservation]);

  const handleConfirm = async () => {
    try {
      const res = await fetch(`/api/reservations/${reservationId}/confirm`, {
        method: 'POST',
      });

      if (res.status === 410) {
        setExpired(true);
        alert('Reservation expired');
        return;
      }

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Failed to confirm');
        return;
      }

      setReservation((prev) => prev ? { ...prev, status: 'CONFIRMED' } : null);
    } catch (err) {
      console.error(err);
      alert('An error occurred during confirmation');
    }
  };

  const handleCancel = async () => {
    try {
      const res = await fetch(`/api/reservations/${reservationId}/release`, {
        method: 'POST',
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Failed to cancel');
        return;
      }

      setReservation((prev) => prev ? { ...prev, status: 'RELEASED' } : null);
    } catch (err) {
      console.error(err);
      alert('An error occurred during cancellation');
    }
  };

  if (error) return <div className="p-8 text-red-500">{error}</div>;
  if (!reservation) return <div className="p-8">Loading reservation...</div>;

  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '--:--';
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <main className="min-h-screen p-8 bg-gray-50 text-gray-900 flex justify-center items-center">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold mb-6">Checkout</h1>
        
        <div className="space-y-4 mb-8 text-lg">
          <p><strong>Product:</strong> {reservation.product.name}</p>
          <p><strong>Warehouse:</strong> {reservation.warehouse.name}</p>
          <p><strong>Quantity:</strong> {reservation.quantity}</p>
          <p><strong>Status:</strong> <span className="font-semibold">{reservation.status}</span></p>
        </div>

        {reservation.status === 'PENDING' && (
          <div className="mb-8 p-4 bg-gray-100 rounded-md text-center">
            {expired ? (
              <p className="text-red-600 font-bold text-xl">Reservation expired</p>
            ) : (
              <>
                <p className="text-sm text-gray-600 mb-1">Time remaining</p>
                <p className="text-3xl font-mono font-bold text-black">{formatTime(timeLeft)}</p>
              </>
            )}
          </div>
        )}

        {reservation.status === 'PENDING' && !expired && (
          <div className="flex gap-4">
            <button
              onClick={handleCancel}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
            >
              Cancel Reservation
            </button>
            <button
              onClick={handleConfirm}
              className="flex-1 px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800"
            >
              Confirm Purchase
            </button>
          </div>
        )}

        {(reservation.status === 'CONFIRMED' || reservation.status === 'RELEASED' || expired) && (
          <button
            onClick={() => router.push('/')}
            className="w-full mt-4 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
          >
            Back to Products
          </button>
        )}
      </div>
    </main>
  );
}
