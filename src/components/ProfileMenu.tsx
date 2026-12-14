'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import UserProfile from './UserProfile';

export default function ProfileMenu() {
  const [userId, setUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!userId) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 px-4 py-2 rounded-xl bg-amber-400 text-black font-semibold text-sm shadow-lg cursor-pointer"
      >
        Profile
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-4 relative">
            <div className="flex items-center justify-between mb-3 border-b border-zinc-800 pb-2">
              <span className="font-bold text-base">User Profile</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1 rounded-lg bg-zinc-800 text-white border border-zinc-700 text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
            <UserProfile profileId={userId} />
          </div>
        </div>
      ) : null}
    </>
  );
}
