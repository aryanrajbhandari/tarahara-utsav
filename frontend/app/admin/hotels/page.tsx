'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminHotelsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/party-palaces');
  }, [router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="text-center space-y-2">
        <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-stone-500">Redirecting to Party Palaces console...</p>
      </div>
    </div>
  );
}
