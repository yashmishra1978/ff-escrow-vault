'use client';

import React, { useEffect, useRef, useState } from 'react';
import UserProfile from './UserProfile';
import OfferModal from './OfferModal';
import { useMemo as useSupabaseMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function ProfileMenu() {
  const supabase = useSupabaseMemo(() => createClient(), []);
  const [userId, setUserId] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | undefined>(undefined);
  const [selectedUsername, setSelectedUsername] = useState<string | undefined>(undefined);
  const [isOwn, setIsOwn] = useState(false);
  const [offerTarget, setOfferTarget] = useState<{ listing: any; mode: 'buy' | 'offer' } | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);

  useEffect(() => {
    let active = true;
    const syncUser = (id: string | null) => {
      userIdRef.current = id;
      if (active) setUserId(id);
    };

    supabase.auth.getSession().then(({ data }) => {
      syncUser(data.session?.user?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const bindUsernames = () => {
      const nodes = document.querySelectorAll('a, button, span, div, p');
      nodes.forEach((node) => {
        const el = node as HTMLElement;
        if (el.dataset.profileBound === '1') return;
        if (el.children.length > 0) return;
        const text = (el.textContent || '').trim();
        if (!/^@[A-Za-z0-9_.-]+$/.test(text)) return;

        const rect = el.getBoundingClientRect();
        if (rect.height === 0) return;

        const isNavbar = rect.top < 120;
        el.dataset.profileBound = '1';
        el.style.cursor = 'pointer';
        el.title = isNavbar ? 'Open & Edit Your Profile' : `View ${text} Profile`;

        el.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isNavbar) {
            setSelectedProfileId(userIdRef.current || undefined);
            setSelectedUsername(text);
            setIsOwn(true);
          } else {
            setSelectedProfileId(undefined);
            setSelectedUsername(text);
            setIsOwn(false);
          }
          setOpen(true);
        });

        if (isNavbar) {
          const icon = document.createElement('span');
          icon.setAttribute('aria-hidden', 'true');
          icon.style.marginLeft = '6px';
          icon.style.display = 'inline-flex';
          icon.style.alignItems = 'center';
          icon.style.verticalAlign = 'middle';
          const svgNS = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(svgNS, 'svg');
          svg.setAttribute('width', '14');
          svg.setAttribute('height', '14');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.setAttribute('fill', 'none');
          svg.setAttribute('stroke', 'currentColor');
          svg.setAttribute('stroke-width', '2');
          svg.setAttribute('stroke-linecap', 'round');
          svg.setAttribute('stroke-linejoin', 'round');
          const p1 = document.createElementNS(svgNS, 'path');
          p1.setAttribute('d', 'M12 20h9');
          const p2 = document.createElementNS(svgNS, 'path');
          p2.setAttribute('d', 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z');
          svg.appendChild(p1);
          svg.appendChild(p2);
          icon.appendChild(svg);
          el.appendChild(icon);
        }
      });
    };

    bindUsernames();
    const observer = new MutationObserver(bindUsernames);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [userId]);

  if (!open) return null;

  return (
    <>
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
        <UserProfile
          profileId={selectedProfileId}
          username={selectedUsername}
          isOwnProfile={isOwn}
          currentUserId={currentUserProfile?.id || userId || null}
          onSelectListingOffer={(item, mode) => {
            setOpen(false);
            setOfferTarget({ listing: item, mode });
          }}
        />
      </div>
    </div>
      {offerTarget && (
        <OfferModal
          listing={offerTarget.listing}
          buyerProfile={currentUserProfile || { id: userId || '', username: 'Buyer' }}
          initialMode={offerTarget.mode}
          onClose={() => setOfferTarget(null)}
          onDealCreated={() => {
            setOfferTarget(null);
            window.location.reload();
          }}
          onOpenTerms={() => setOfferTarget(null)}
        />
      )}
    </>
  );
}