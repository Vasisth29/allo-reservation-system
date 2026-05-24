'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Product = {
  id: string;
  name: string;
  warehouses: {
    warehouseId: string;
    warehouseName: string;
    totalUnits: number;
    reservedUnits: number;
    availableUnits: number;
  }[];
};

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/products')
      .then((res) => res.json())
      .then((data) => {
        setProducts(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError('Failed to load products');
        setLoading(false);
      });
  }, []);

  const handleReserve = async (productId: string, warehouseId: string) => {
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, warehouseId, quantity: 1 }),
      });

      const data = await res.json();

      if (res.status === 409) {
        // Handle 409 Conflict visibly
        alert('Not enough stock available');
        return;
      }

      if (!res.ok) {
        alert(data.error || 'Failed to reserve');
        return;
      }

      // Redirect to checkout
      router.push(`/checkout/${data.id}`);
    } catch (err) {
      console.error(err);
      alert('An error occurred during reservation');
    }
  };

  if (loading) return <div className="p-8">Loading products...</div>;
  if (error) return <div className="p-8 text-red-500">{error}</div>;

  return (
    <main className="min-h-screen p-8 bg-gray-50 text-gray-900">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Products</h1>
        
        <div className="space-y-8">
          {products.map((product) => (
            <div key={product.id} className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-2xl font-semibold mb-4">{product.name}</h2>
              
              <div className="grid gap-4 md:grid-cols-2">
                {product.warehouses.map((wh) => (
                  <div key={wh.warehouseId} className="border p-4 rounded-md">
                    <h3 className="font-medium text-lg mb-2">{wh.warehouseName}</h3>
                    <p className="text-sm text-gray-600">Total Stock: {wh.totalUnits}</p>
                    <p className="text-sm text-gray-600 mb-4 font-semibold">Available Stock: {wh.availableUnits}</p>
                    
                    <button
                      onClick={() => handleReserve(product.id, wh.warehouseId)}
                      disabled={wh.availableUnits <= 0}
                      className="w-full bg-black text-white py-2 rounded-md hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {wh.availableUnits > 0 ? 'Reserve' : 'Out of Stock'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
