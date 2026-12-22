'use client';
// Typing 5 4 7 anywhere on the site opens the page at /547/. It is not linked, listed or explained anywhere.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function Typed() {
  const router = useRouter();
  useEffect(() => {
    let last = '';
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || (e.target as Element | null)?.closest?.('input, textarea, select')) return;
      last = (last + e.key).slice(-3);
      if (last === '547') { last = ''; router.push('/547/'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);
  return null;
}
