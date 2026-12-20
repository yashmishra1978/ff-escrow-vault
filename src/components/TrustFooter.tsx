'use client';

import React, { useCallback, useEffect, useState } from 'react';
  const [chatOpen, setChatOpen] = useState(false);
import AdminChatModal from './AdminChatModal';
import { createClient } from '@/lib/supabase/client';
import AdminChatModal from './AdminChatModal';

const ADMIN_EMAIL = 'yashmishrabolte@gmail.com';

const SOCIAL_HANDLES = [
  { label: 'WhatsApp', href: 'https://whatsapp.com/channel/0029Vb7WIg94dTnQSxLxLQ27', color: 'hover:text-emerald-400 hover:border-emerald-400/40' },
  { label: 'Instagram', href: 'https://www.instagram.com/yashmishra.ff', color: 'hover:text-pink-400 hover:border-pink-400/40' },
  { label: 'YouTube', href: 'https://youtube.com/@yashmishra.v', color: 'hover:text-red-400 hover:border-red-400/40' },
];

const COMPLAINT_CATEGORIES = [
  'Scam / Fraud',
  'Payment Issue',
  'ID Recovery / Login',
  'Wrong Account Details',
  'Other',
];

const STATUS_OPTIONS = ['Pending', 'In Review', 'Resolved', 'Rejected'] as const;

interface DealProof {
  id: string;
  deal_id?: string | null;
  title: string;
  amount: number | null;
  description: string | null;
  image_url: string | null;
  payment_ss_url?: string | null;
  buyer_rating?: number | null;
  buyer_feedback?: string | null;
  seller_rating?: number | null;
  seller_feedback?: string | null;
  created_at: string;
}

interface Complaint {
  id: string;
  user_id: string | null;
  user_email: string | null;
  category: string | null;
  subject: string;
  deal_ref: string | null;
  contact: string;
  message: string;
  evidence_url: string | null;
  status: string;
  admin_reply: string | null;
  created_at: string;
}

function getWhatsAppLink(contact: string): string | null {
  const digits = contact.replace(/\D/g, '');
  if (digits.length === 10) return `https://wa.me/91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `https://wa.me/${digits}`;
  return null;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Resolved':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    case 'In Review':
      return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
    case 'Rejected':
      return 'bg-red-500/20 text-red-300 border-red-500/30';
    default:
      return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
  }
}

export default function TrustFooter() {
  const supabase = React.useMemo(() => createClient(), []);
  const [modal, setModal] = useState<'proofs' | 'complaint' | 'admin_complaints' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [isProfileAdmin, setIsProfileAdmin] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const isAdmin = isProfileAdmin || (userEmail || '').toLowerCase() === ADMIN_EMAIL;

  // Proofs state
  const [proofs, setProofs] = useState<DealProof[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [loadingProofs, setLoadingProofs] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [pAmount, setPAmount] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [pDesc, setPDesc] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [pImageUrl, setPImageUrl] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [proofNotice, setProofNotice] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  // Complaints state
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [cCategory, setCCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [chatOpen, setChatOpen] = useState(false);
  const [cSubject, setCSubject] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [cDealRef, setCDealRef] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [cContact, setCContact] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [cMessage, setCMessage] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [cEvidenceUrl, setCEvidenceUrl] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [compNotice, setCompNotice] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  // Admin panel complaints controls
  const [adminFilter, setAdminFilter] = useState<string>('All');
  const [chatOpen, setChatOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [chatOpen, setChatOpen] = useState(false);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [chatOpen, setChatOpen] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null);
      setUserEmail(data.session?.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserId(session?.user?.id ?? null);
      setUserEmail(session?.user?.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProofs = useCallback(async () => {
    setLoadingProofs(true);
    const { data } = await supabase
      .from('deal_proofs')
      .select('*')
      .order('created_at', { ascending: false });
    setProofs((data as DealProof[]) || []);
    setLoadingProofs(false);
  }, []);

  const loadComplaints = useCallback(async () => {
    if (!userId) {
      setComplaints([]);
      return;
    }
    setLoadingComplaints(true);
    const { data, error } = await supabase
      .from('customer_complaints')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setAdminNotice('Load error: ' + error.message);
    const rows = (data as Complaint[]) || [];
    setComplaints(rows);
    setPendingCount(rows.filter((r) => (r.status || 'Pending') === 'Pending').length);

    const nextReplies: Record<string, string> = {};
    const nextStatuses: Record<string, string> = {};
    rows.forEach((r) => {
      nextReplies[r.id] = r.admin_reply || '';
      nextStatuses[r.id] = r.status || 'Pending';
    });
    setReplyDrafts(nextReplies);
    setStatusDrafts(nextStatuses);
    setLoadingComplaints(false);
  }, [userId]);

  // Keep admin pending count synced on login
  useEffect(() => {
    if (userId) {
      supabase.from('profiles').select('role').eq('id', userId).maybeSingle().then(({ data }) => {
        setIsProfileAdmin((data?.role || '').toLowerCase() === 'admin');
      });
    } else {
      setIsProfileAdmin(false);
    }
    if (isAdmin && userId) {
      loadComplaints();
    }
  }, [isAdmin, userId, loadComplaints]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      if (modal === 'proofs') await loadProofs();
      if (modal === 'complaint' || modal === 'admin_complaints') await loadComplaints();
    };
    void run();
    return () => {
      active = false;
    };
  }, [modal, loadProofs, loadComplaints]);

  // Inject "Verified Deals" (for all) & "Complaints" Admin section button (Admin only)
  useEffect(() => {
    const injectButtons = () => {
      const navCandidates = Array.from(document.querySelectorAll('header button, header a, nav button, nav a'));
      const anchor = navCandidates.find((el) => /terms\s*&\s*rules/i.test((el.textContent || '').trim()));

      if (anchor && anchor.parentElement) {
        if (!document.getElementById('nav-verified-deals-btn')) {
          const btn = document.createElement('button');
          btn.id = 'nav-verified-deals-btn';
          btn.type = 'button';
          btn.className =
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs sm:text-sm font-semibold hover:bg-emerald-500/25 transition cursor-pointer';
          const dot = document.createElement('span');
          dot.style.width = '7px';
          dot.style.height = '7px';
          dot.style.borderRadius = '9999px';
          dot.style.background = '#34d399';
          dot.style.boxShadow = '0 0 8px #34d399';
          dot.style.display = 'inline-block';
          const label = document.createElement('span');
          label.textContent = 'Verified Deals';
          btn.appendChild(dot);
          btn.appendChild(label);
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setModal('proofs');
          });
          anchor.insertAdjacentElement('afterend', btn);
        }

        const existingAdminNav = document.getElementById('nav-admin-complaints-btn');
        if (isAdmin) {
          const safeCount = Math.max(0, Math.floor(Number(pendingCount) || 0));
          const renderComplaintsBtn = (el: HTMLElement) => {
            const label = document.createElement('span');
            label.textContent = 'Complaints';
            if (safeCount > 0) {
              const badge = document.createElement('span');
              badge.style.cssText =
                'padding:1px 6px;border-radius:9999px;background:#ef4444;color:#fff;font-size:11px;font-weight:700;';
              badge.textContent = String(safeCount);
              el.replaceChildren(label, badge);
            } else {
              el.replaceChildren(label);
            }
          };
          if (!existingAdminNav) {
            const cBtn = document.createElement('button');
            cBtn.id = 'nav-admin-complaints-btn';
            cBtn.type = 'button';
            cBtn.dataset.count = String(safeCount);
            cBtn.className =
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/15 border border-red-400/40 text-red-300 text-xs sm:text-sm font-semibold hover:bg-red-500/25 transition cursor-pointer';
            renderComplaintsBtn(cBtn);
            cBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              setModal('admin_complaints');
            });
            const verifiedBtn = document.getElementById('nav-verified-deals-btn');
            (verifiedBtn || anchor).insertAdjacentElement('afterend', cBtn);
          } else if (existingAdminNav.dataset.count !== String(safeCount)) {
            existingAdminNav.dataset.count = String(safeCount);
            renderComplaintsBtn(existingAdminNav);
          }
        } else if (existingAdminNav) {
          existingAdminNav.remove();
        }
      }

      // Also inject a dedicated "Complaints" tab inside Admin Panel section when open
      const existingPanelTab = document.getElementById('admin-panel-complaints-tab');
      if (isAdmin) {
        const allButtons = Array.from(document.querySelectorAll('main button, section button, div button'));
        const adminTabAnchor = allButtons.find((el) => {
          if (el.id === 'nav-admin-complaints-btn' || el.id === 'admin-panel-complaints-tab') return false;
          const rect = el.getBoundingClientRect();
          if (rect.top < 90 || rect.height === 0) return false;
          return /pending\s*approvals|all\s*listings|active\s*deals|escrow\s*deals|pending\s*listings|review\s*queue/i.test(
            (el.textContent || '').trim()
          );
        });

        const labelText = pendingCount > 0 ? `Complaints (${pendingCount})` : 'Complaints';
        if (adminTabAnchor && adminTabAnchor.parentElement) {
          if (!existingPanelTab) {
            const tabBtn = document.createElement('button');
            tabBtn.id = 'admin-panel-complaints-tab';
            tabBtn.type = 'button';
            tabBtn.className =
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-400/40 text-red-300 text-xs sm:text-sm font-semibold hover:bg-red-500/25 transition cursor-pointer';
            tabBtn.textContent = labelText;
            tabBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              setModal('admin_complaints');
            });
            adminTabAnchor.parentElement.appendChild(tabBtn);
          } else if (existingPanelTab.textContent !== labelText) {
            existingPanelTab.textContent = labelText;
          }
        }
      } else if (existingPanelTab) {
        existingPanelTab.remove();
      }
    };

    let observer: MutationObserver | null = null;
    const timer = window.setTimeout(() => {
      injectButtons();
      observer = new MutationObserver(injectButtons);
      observer.observe(document.body, { childList: true, subtree: true });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [isAdmin, pendingCount]);

  async function handleProofUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setProofNotice(null);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const path = `proofs/deal-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      setPImageUrl(data.publicUrl);
      setProofNotice('Screenshot uploaded. Click Add Verified Deal now.');
    } catch {
      setProofNotice('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  async function handleAddProof(e: React.FormEvent) {
    e.preventDefault();
    if (!pTitle.trim()) return;
    setUploading(true);
    setProofNotice(null);
    const { error } = await supabase.from('deal_proofs').insert({
      title: pTitle.trim(),
      amount: pAmount ? Number(pAmount) : null,
      description: pDesc.trim() || null,
      image_url: pImageUrl.trim() || null,
      created_by: userId,
    });
    if (error) {
      setProofNotice('Error adding verified deal: ' + error.message);
    } else {
      setPTitle('');
      setPAmount('');
      setPDesc('');
      setPImageUrl('');
      setProofNotice('Verified deal added.');
      await loadProofs();
    }
    setUploading(false);
  }

    const [ssBusyId, setSsBusyId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  async function handleCardPaymentSsUpload(
    proofId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isAdmin) return;
    setSsBusyId(proofId);
    setProofNotice(null);
    try {
      const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const safeExt = rawExt || 'jpg';
      const ownerFolder = userId || 'admin';
      const filePath = `${ownerFolder}/verified-ss-${proofId}-${Date.now()}.${safeExt}`;
      const { error: upErr } = await supabase.storage
        .from('vault-images')
        .upload(filePath, file, {
          upsert: false,
          ...(file.type ? { contentType: file.type } : {}),
        });
      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage.from('vault-images').getPublicUrl(filePath);
      const { error: updErr } = await supabase
        .from('deal_proofs')
        .update({ payment_ss_url: pubData.publicUrl })
        .eq('id', proofId);
      if (updErr) throw updErr;

      setProofNotice('Payment proof screenshot attached to card!');
      await loadProofs();
    } catch (err: unknown) {
      setProofNotice(
        'Payment SS error: ' + (err instanceof Error ? err.message : 'Upload failed.')
      );
    } finally {
      setSsBusyId(null);
    }
  }
  async function handleDeleteProof(id: string) {
    setProofNotice(null);
    const { data, error } = await supabase
      .from('deal_proofs')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) {
      setProofNotice('Delete error: ' + error.message);
      return;
    }
    if (!data || data.length === 0) {
      setProofNotice('Delete blocked (0 rows deleted). Please sign out and sign in again as Admin.');
      return;
    }
    setProofNotice('Verified deal deleted.');
    await loadProofs();
  }

  async function handleEvidenceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEvidence(true);
    setCompNotice(null);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const path = `complaints/proof-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      setCEvidenceUrl(data.publicUrl);
      setCompNotice('Screenshot attached. Click Submit Complaint now.');
    } catch {
      setCompNotice('Screenshot upload failed (optional?you can submit without a screenshot).');
    } finally {
      setUploadingEvidence(false);
    }
  }

  async function handleComplaintSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cSubject.trim() || !cContact.trim() || !cMessage.trim()) return;
    setSubmitting(true);
    setCompNotice(null);
    const { error } = await supabase.from('customer_complaints').insert({
      user_id: userId,
      user_email: userEmail,
      category: cCategory,
      subject: cSubject.trim(),
      deal_ref: cDealRef.trim() || null,
      contact: cContact.trim(),
      message: cMessage.trim(),
      evidence_url: cEvidenceUrl || null,
      status: 'Pending',
    });
    if (error) {
      setCompNotice('Submission failed: ' + error.message);
    } else {
      setCSubject('');
      setCDealRef('');
      setCContact('');
      setCMessage('');
      setCEvidenceUrl('');
      setCompNotice('Your complaint has been submitted. Admin will review and reply shortly.');
      await loadComplaints();
    }
    setSubmitting(false);
  }

  async function handleAdminSaveComplaint(id: string) {
    setSavingId(id);
    setAdminNotice(null);
    const nextStatus = statusDrafts[id] || 'Pending';
    const nextReply = (replyDrafts[id] || '').trim();
    const { error } = await supabase
      .from('customer_complaints')
      .update({
        status: nextStatus,
        admin_reply: nextReply || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      setAdminNotice('Update failed: ' + error.message);
    } else {
      setAdminNotice('Complaint status and reply updated.');
      await loadComplaints();
    }
    setSavingId(null);
  }

  async function handleDeleteComplaint(id: string) {
    setAdminNotice(null);
    const { error } = await supabase.from('customer_complaints').delete().eq('id', id);
    if (error) {
      setAdminNotice('Delete failed: ' + error.message);
    } else {
      await loadComplaints();
    }
  }

  const filteredAdminComplaints = complaints.filter((c) => {
    const matchesStatus = adminFilter === 'All' || (c.status || 'Pending') === adminFilter;
    const q = adminSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.subject.toLowerCase().includes(q) ||
      c.message.toLowerCase().includes(q) ||
      c.contact.toLowerCase().includes(q) ||
      (c.user_email || '').toLowerCase().includes(q) ||
      (c.deal_ref || '').toLowerCase().includes(q) ||
      (c.category || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const statTotal = complaints.length;
  const statPending = complaints.filter((c) => (c.status || 'Pending') === 'Pending').length;
  const statReview = complaints.filter((c) => c.status === 'In Review').length;
  const statResolved = complaints.filter((c) => c.status === 'Resolved').length;

  return (
    <>
      {isAdmin ? (
        <button
          type="button"
          onClick={() => setModal('admin_complaints')}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-red-600 text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-900/40 hover:bg-red-500 transition cursor-pointer border border-red-400/50"
        >
          <span>Admin Complaints</span>
          {pendingCount > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-white text-red-600 text-xs font-extrabold">
              {pendingCount}
            </span>
          ) : null}
        </button>
      ) : null}

      <footer className="relative z-10 border-t border-zinc-800/80 bg-[#08080b]/95 backdrop-blur-md text-zinc-300">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <div className="text-lg font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
              YashMIshra
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Trusted FF Escrow Vault â€¢ Verified Deals & Safe Account Trading
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setModal('proofs')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-sm font-semibold hover:bg-emerald-500/20 cursor-pointer transition"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Verified Deals
            </button>
            <button
              type="button"
              onClick={() => setModal('complaint')}
              className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm font-semibold hover:bg-red-500/20 cursor-pointer transition"
            >
              Customer Complaint
            </button>
            <button onClick={() => setChatOpen(true)} className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-400 hover:bg-amber-500/20 transition">Admin Support</button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setModal('admin_complaints')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-sm font-semibold hover:bg-amber-400/25 cursor-pointer transition"
              >
                Admin Complaints
                {pendingCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-bold">
                    {pendingCount}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {SOCIAL_HANDLES.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300 transition ${item.color}`}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Verified Deals Modal */}
      {modal === 'proofs' ? (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-emerald-400">Verified Deals & Trust Vault</h2>
                <p className="text-xs text-zinc-400">Real completed & admin-verified escrow deals</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-3 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-sm cursor-pointer"
              >
                Close
              </button>
            </div>

            {isAdmin ? (
              <form onSubmit={handleAddProof} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="text-sm font-semibold text-emerald-300">Add Verified Deal (Admin)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Deal Title (e.g. 80 LVL Cobra ID Sold)"
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Deal Amount in â‚¹ (Optional)"
                    value={pAmount}
                    onChange={(e) => setPAmount(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Short Note / Buyer Feedback (Optional)"
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm sm:col-span-2"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProofUpload}
                    className="text-xs text-zinc-300 sm:col-span-2"
                  />
                </div>
                {proofNotice ? <div className="text-xs text-amber-300">{proofNotice}</div> : null}
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 rounded-lg bg-emerald-400 text-black font-semibold text-sm cursor-pointer disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Add Verified Deal'}
                </button>
              </form>
            ) : null}

            {loadingProofs ? (
              <div className="text-sm text-zinc-400 py-6">Loading verified deals...</div>
            ) : proofs.length === 0 ? (
              <div className="text-sm text-zinc-400 py-6 text-center">No verified deals uploaded yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {proofs.map((item) => {
                  const renderStars = (n?: number | null) =>
                    n && n > 0 ? 'â˜…'.repeat(Math.min(5, n)) + 'â˜†'.repeat(Math.max(0, 5 - n)) : '';
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col"
                    >
                      {item.image_url || item.payment_ss_url ? (
                        <div
                          className={`grid ${
                            item.image_url && item.payment_ss_url ? 'grid-cols-2 gap-0.5 bg-zinc-800' : 'grid-cols-1'
                          }`}
                        >
                          {item.image_url ? (
                            <div className="relative bg-black">
                              <img
                                src={item.image_url}
                                alt={item.title}
                                className="w-full h-44 object-cover"
                              />
                              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold text-zinc-200">
                                ID Profile
                              </span>
                            </div>
                          ) : null}
                          {item.payment_ss_url ? (
                            <a
                              href={item.payment_ss_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="relative bg-black block group"
                              title="Open Payment Proof Screenshot"
                            >
                              <img
                                src={item.payment_ss_url}
                                alt="Payment Proof"
                                className="w-full h-44 object-cover group-hover:opacity-90 transition"
                              />
                              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-emerald-500/90 text-[10px] font-bold text-zinc-950">
                                Payment Proof â†—
                              </span>
                            </a>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-sm text-white leading-snug">
                            {item.title}
                          </span>
                          {item.amount ? (
                            <span className="text-xs font-bold text-emerald-400 shrink-0">
                              â‚¹{Number(item.amount).toLocaleString('en-IN')}
                            </span>
                          ) : null}
                        </div>

                        {item.description ? (
                          <p className="text-[11px] text-zinc-400 leading-relaxed">{item.description}</p>
                        ) : null}

                        {item.buyer_rating || item.buyer_feedback ? (
                          <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2.5 space-y-0.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-emerald-300">Buyer Review</span>
                              {item.buyer_rating ? (
                                <span className="text-amber-400 tracking-tight">
                                  {renderStars(item.buyer_rating)}
                                </span>
                              ) : null}
                            </div>
                            {item.buyer_feedback ? (
                              <p className="text-xs text-zinc-200">â€œ{item.buyer_feedback}â€</p>
                            ) : null}
                          </div>
                        ) : null}

                        {item.seller_rating || item.seller_feedback ? (
                          <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2.5 space-y-0.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-sky-300">Seller Review</span>
                              {item.seller_rating ? (
                                <span className="text-amber-400 tracking-tight">
                                  {renderStars(item.seller_rating)}
                                </span>
                              ) : null}
                            </div>
                            {item.seller_feedback ? (
                              <p className="text-xs text-zinc-200">â€œ{item.seller_feedback}â€</p>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="flex items-center justify-between pt-2 mt-auto border-t border-zinc-800/80">
                          <span className="text-[11px] text-emerald-400 font-semibold">
                            âœ“ Admin Verified Deal
                          </span>
                          {isAdmin ? (
                            <div className="flex items-center gap-3">
                              <label className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
                                {ssBusyId === item.id
                                  ? 'Uploading...'
                                  : item.payment_ss_url
                                    ? 'Change SS'
                                    : '+ Payment SS'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={ssBusyId === item.id}
                                  onChange={(e) => handleCardPaymentSsUpload(item.id, e)}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleDeleteProof(item.id)}
                                className="text-xs text-red-400 hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Customer Complaint Modal */}
      {modal === 'complaint' ? (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-red-400">Customer Complaint & Support</h2>
                <p className="text-xs text-zinc-400">Submit any deal issue or scam report here - it goes directly to Admin</p>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setModal('admin_complaints')}
                    className="px-3 py-1 rounded-lg bg-amber-400 text-black font-semibold text-xs cursor-pointer"
                  >
                    Open Admin Panel
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-3 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-sm cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <form onSubmit={handleComplaintSubmit} className="space-y-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={cCategory}
                  onChange={(e) => setCCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm text-white"
                >
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Issue Subject (e.g. Payment / ID Recovery)"
                  value={cSubject}
                  onChange={(e) => setCSubject(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
                />
                <input
                  type="text"
                  placeholder="Deal ID / Seller @username (Optional)"
                  value={cDealRef}
                  onChange={(e) => setCDealRef(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Your WhatsApp / Phone / Email"
                  value={cContact}
                  onChange={(e) => setCContact(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the issue in detail..."
                  value={cMessage}
                  onChange={(e) => setCMessage(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm sm:col-span-2"
                />
                <label className="text-xs text-zinc-400 space-y-1 sm:col-span-2">
                  <span>Screenshot Proof (Optional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleEvidenceUpload}
                    className="block w-full text-xs text-zinc-300"
                  />
                </label>
              </div>
              {compNotice ? <div className="text-xs text-amber-300">{compNotice}</div> : null}
              <button
                type="submit"
                disabled={submitting || uploadingEvidence}
                className="px-4 py-2 rounded-lg bg-red-500 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : uploadingEvidence ? 'Uploading Screenshot...' : 'Submit Complaint'}
              </button>
            </form>

            {userId ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Your Submitted Complaints ({complaints.filter((c) => c.user_id === userId).length})
                </div>
                {loadingComplaints ? (
                  <div className="text-xs text-zinc-400">Loading...</div>
                ) : complaints.filter((c) => c.user_id === userId).length === 0 ? (
                  <div className="text-xs text-zinc-500">You have not submitted any complaints yet.</div>
                ) : (
                  complaints
                    .filter((c) => c.user_id === userId)
                    .map((c) => (
                      <div key={c.id} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{c.subject}</span>
                            {c.category ? (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                                {c.category}
                              </span>
                            ) : null}
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-md border font-medium ${getStatusBadgeClass(c.status)}`}>
                            {c.status}
                          </span>
                        </div>
                        {c.deal_ref ? <div className="text-xs text-zinc-400">Ref: {c.deal_ref}</div> : null}
                        <p className="text-xs text-zinc-300">{c.message}</p>
                        {c.admin_reply ? (
                          <div className="mt-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
                            <span className="font-semibold text-emerald-400">Admin Reply: </span>
                            {c.admin_reply}
                          </div>
                        ) : null}
                      </div>
                    ))
                )}
              </div>
            ) : (
              <div className="text-xs text-zinc-400">
                Tip: Sign in before submitting a complaint to track its live status and Admin reply here.
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Dedicated Admin Panel: Complaints Section */}
      {modal === 'admin_complaints' && isAdmin ? (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-red-400">Admin Panel â€” Customer Complaints</h2>
                <p className="text-xs text-zinc-400">Manage all user complaints, update status, and send replies</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadComplaints()}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-xs font-medium cursor-pointer"
                >
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-sm cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="text-xs text-zinc-400">Total Complaints</div>
                <div className="text-2xl font-bold mt-1">{statTotal}</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900 border border-amber-500/25">
                <div className="text-xs text-amber-300">Pending</div>
                <div className="text-2xl font-bold text-amber-400 mt-1">{statPending}</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900 border border-sky-500/25">
                <div className="text-xs text-sky-300">In Review</div>
                <div className="text-2xl font-bold text-sky-400 mt-1">{statReview}</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900 border border-emerald-500/25">
                <div className="text-xs text-emerald-300">Resolved</div>
                <div className="text-2xl font-bold text-emerald-400 mt-1">{statResolved}</div>
              </div>
            </div>

            {/* Filter & Search */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex flex-wrap gap-2">
                {['All', ...STATUS_OPTIONS].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAdminFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      adminFilter === st ? 'bg-amber-400 text-black' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Search subject, contact, email, deal ref..."
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-sm sm:w-72"
              />
            </div>

            {adminNotice ? (
              <div className="p-2.5 rounded-lg bg-zinc-900 border border-amber-500/30 text-xs text-amber-300">
                {adminNotice}
              </div>
            ) : null}

            {/* Complaints List */}
            {loadingComplaints ? (
              <div className="text-sm text-zinc-400 py-6">Loading complaints...</div>
            ) : filteredAdminComplaints.length === 0 ? (
              <div className="text-sm text-zinc-400 py-8 text-center">No complaints match this filter.</div>
            ) : (
              <div className="space-y-4">
                {filteredAdminComplaints.map((c) => {
                  const waLink = getWhatsAppLink(c.contact);
                  return (
                    <div key={c.id} className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-base">{c.subject}</span>
                            {c.category ? (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                                {c.category}
                              </span>
                            ) : null}
                            <span className={`text-xs px-2 py-0.5 rounded-md border font-medium ${getStatusBadgeClass(c.status)}`}>
                              {c.status}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 flex flex-wrap gap-3">
                            <span>User: {c.user_email || 'Guest'}</span>
                            <span>Contact: {c.contact}</span>
                            {c.deal_ref ? <span>Deal Ref: {c.deal_ref}</span> : null}
                            <span>{new Date(c.created_at).toLocaleString('en-IN')}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25"
                            >
                              WhatsApp User
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleDeleteComplaint(c.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs cursor-pointer hover:bg-red-500/20"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-zinc-200 bg-zinc-950/70 p-3 rounded-lg border border-zinc-800 whitespace-pre-wrap">
                        {c.message}
                      </p>

                      {c.evidence_url ? (
                        <div>
                          <a
                            href={c.evidence_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block"
                          >
                            <img
                              src={c.evidence_url}
                              alt="Complaint Proof"
                              className="max-h-44 rounded-lg border border-zinc-700 object-contain bg-black"
                            />
                          </a>
                        </div>
                      ) : null}

                      {/* Admin Action Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-zinc-800">
                        <select
                          value={statusDrafts[c.id] || c.status || 'Pending'}
                          onChange={(e) => setStatusDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                          className="sm:col-span-3 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Write an Admin reply (visible to the user)..."
                          value={replyDrafts[c.id] ?? ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                          className="sm:col-span-6 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={savingId === c.id}
                          onClick={() => handleAdminSaveComplaint(c.id)}
                          className="sm:col-span-3 px-3 py-2 rounded-lg bg-amber-400 text-black font-semibold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {savingId === c.id ? 'Saving...' : 'Save Update'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}
          <AdminChatModal open={chatOpen} onClose={() => setChatOpen(false)} />
    </>
  );
}
