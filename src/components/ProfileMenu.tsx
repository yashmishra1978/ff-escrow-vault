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

  useEffect(() => {
    if (!userId) return;

    const bindUsername = () => {
      const nodes = document.querySelectorAll('header *, nav *, a, button, span, div');
      nodes.forEach((node) => {
        const el = node as HTMLElement;
        if (el.dataset.profileEditBound === '1') return;
        if (el.children.length > 0) return;
        const text = (el.textContent || '').trim();
        if (!/^@[A-Za-z0-9_.-]+$/.test(text)) return;
        const rect = el.getBoundingClientRect();
        if (rect.top > 120 || rect.height === 0) return;

        el.dataset.profileEditBound = '1';
        el.style.cursor = 'pointer';
        el.title = 'Edit Profile';
        el.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        });

        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.style.marginLeft = '6px';
        icon.style.display = 'inline-flex';
        icon.style.alignItems = 'center';
        icon.style.verticalAlign = 'middle';
        icon.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
        el.appendChild(icon);
      });
    };

    bindUsername();
    const observer = new MutationObserver(bindUsername);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [userId]);

  if (!userId || !open) return null;

  return (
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
  );
}