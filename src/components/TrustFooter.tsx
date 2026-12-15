'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const ADMIN_EMAIL = 'yashmishrabolte@gmail.com';

const SOCIAL_HANDLES = [
  { label: 'WhatsApp', href: 'https://wa.me/918667280845', color: 'hover:text-emerald-400 hover:border-emerald-400/40' },
  { label: 'Instagram', href: 'https://instagram.com/', color: 'hover:text-pink-400 hover:border-pink-400/40' },
  { label: 'Discord', href: 'https://discord.com/', color: 'hover:text-indigo-400 hover:border-indigo-400/40' },
  { label: 'YouTube', href: 'https://youtube.com/', color: 'hover:text-red-400 hover:border-red-400/40' },
];

interface DealProof {
  id: string;
  title: string;
  amount: number | null;
  description: string | null;
  image_url: string | null;
  created_at: string;
}

interface Complaint {
  id: string;
  subject: string;
  deal_ref: string | null;
  contact: string;
  message: string;
  status: string;
  user_email: string | null;
  created_at: string;
}

export default function TrustFooter() {
  const [modal, setModal] = useState<'proofs' | 'complaint' | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const isAdmin = (userEmail || '').toLowerCase() === ADMIN_EMAIL;

  const [proofs, setProofs] = useState<DealProof[]>([]);
  const [loadingProofs, setLoadingProofs] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pAmount, setPAmount] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [proofNotice, setProofNotice] = useState<string | null>(null);

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [cSubject, setCSubject] = useState('');
  const [cDealRef, setCDealRef] = useState('');
  const [cContact, setCContact] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [compNotice, setCompNotice] = useState<string | null>(null);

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

  // Inject "Verified Deals" button into top navbar next to Terms & Rules
  useEffect(() => {
    const injectNavButton = () => {
      if (document.getElementById('nav-verified-deals-btn')) return;
      const candidates = Array.from(document.querySelectorAll('header button, header a, nav button, nav a'));
      const anchor = candidates.find((el) => /terms\s*&\s*rules|my\s*deals/i.test((el.textContent || '').trim()));
      if (!anchor || !anchor.parentElement) return;

      const btn = document.createElement('button');
      btn.id = 'nav-verified-deals-btn';
      btn.type = 'button';
      btn.className =
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs sm:text-sm font-semibold hover:bg-emerald-500/25 transition cursor-pointer';
      btn.innerHTML =
        '<span style="width:7px;height:7px;border-radius:9999px;background:#34d399;box-shadow:0 0 8px #34d399;display:inline-block;"></span><span>Verified Deals</span>';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setModal('proofs');
      });

      anchor.insertAdjacentElement('afterend', btn);
    };

    injectNavButton();
    const observer = new MutationObserver(injectNavButton);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      const existing = document.getElementById('nav-verified-deals-btn');
      if (existing) existing.remove();
    };
  }, []);

  async function loadProofs() {
    setLoadingProofs(true);
    const { data } = await supabase
      .from('deal_proofs')
      .select('*')
      .order('created_at', { ascending: false });
    setProofs((data as DealProof[]) || []);
    setLoadingProofs(false);
  }

  async function loadComplaints() {
    if (!userId) return;
    const { data } = await supabase
      .from('customer_complaints')
      .select('*')
      .order('created_at', { ascending: false });
    setComplaints((data as Complaint[]) || []);
  }

  useEffect(() => {
    if (modal === 'proofs') loadProofs();
    if (modal === 'complaint') loadComplaints();
  }, [modal, userId]);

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
      setProofNotice('Screenshot upload ho gaya. Ab Add Verified Deal par click karein.');
    } catch {
      setProofNotice('Upload fail hua, dobara try karein.');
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
      setProofNotice('Add karne mein error aaya: ' + error.message);
    } else {
      setPTitle('');
      setPAmount('');
      setPDesc('');
      setPImageUrl('');
      setProofNotice('Verified deal add ho gaya.');
      await loadProofs();
    }
    setUploading(false);
  }

  async function handleDeleteProof(id: string) {
    await supabase.from('deal_proofs').delete().eq('id', id);
    await loadProofs();
  }

  async function handleComplaintSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cSubject.trim() || !cContact.trim() || !cMessage.trim()) return;
    setSubmitting(true);
    setCompNotice(null);
    const { error } = await supabase.from('customer_complaints').insert({
      user_id: userId,
      user_email: userEmail,
      subject: cSubject.trim(),
      deal_ref: cDealRef.trim() || null,
      contact: cContact.trim(),
      message: cMessage.trim(),
      status: 'Pending',
    });
    if (error) {
      setCompNotice('Submit fail hua: ' + error.message);
    } else {
      setCSubject('');
      setCDealRef('');
      setCContact('');
      setCMessage('');
      setCompNotice('Aapki complaint submit ho gayi hai. Admin jaldi contact karenge.');
      await loadComplaints();
    }
    setSubmitting(false);
  }

  async function handleToggleStatus(id: string, current: string) {
    const next = current === 'Resolved' ? 'Pending' : 'Resolved';
    await supabase.from('customer_complaints').update({ status: next }).eq('id', id);
    await loadComplaints();
  }

  return (
    <>
      <footer className="mt-12 border-t border-zinc-800/80 bg-zinc-950/90 text-zinc-300">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <div className="text-lg font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
              YASHMISHRA
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Trusted FF Escrow Vault • Verified Deals & Safe Account Trading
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
                    placeholder="Deal Amount in ₹ (Optional)"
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
              <div className="text-sm text-zinc-400 py-6">Verified deals load ho rahe hain...</div>
            ) : proofs.length === 0 ? (
              <div className="text-sm text-zinc-400 py-6 text-center">Abhi koi verified deal upload nahi hua hai.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {proofs.map((item) => (
                  <div key={item.id} className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.title} className="w-full h-48 object-cover bg-black" />
                    ) : null}
                    <div className="p-3 space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{item.title}</span>
                        {item.amount ? (
                          <span className="text-xs font-bold text-emerald-400">
                            ₹{Number(item.amount).toLocaleString('en-IN')}
                          </span>
                        ) : null}
                      </div>
                      {item.description ? <p className="text-xs text-zinc-400">{item.description}</p> : null}
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-[11px] text-emerald-400">✓ Admin Verified Deal</span>
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteProof(item.id)}
                            className="text-xs text-red-400 hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {modal === 'complaint' ? (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-red-400">Customer Complaint & Support</h2>
                <p className="text-xs text-zinc-400">Koi bhi deal issue ya scam report yahan submit karein</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-3 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-sm cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleComplaintSubmit} className="space-y-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm sm:col-span-2"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Poora issue detail mein likhein..."
                  value={cMessage}
                  onChange={(e) => setCMessage(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-sm sm:col-span-2"
                />
              </div>
              {compNotice ? <div className="text-xs text-amber-300">{compNotice}</div> : null}
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-red-500 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </form>

            {complaints.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  {isAdmin ? 'All Customer Complaints (Admin)' : 'Your Submitted Complaints'}
                </div>
                {complaints.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{c.subject}</span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-md font-medium ${
                          c.status === 'Resolved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    {c.deal_ref ? <div className="text-xs text-zinc-400">Ref: {c.deal_ref}</div> : null}
                    <p className="text-xs text-zinc-300">{c.message}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-400">
                      <span>Contact: {c.contact}</span>
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c.id, c.status)}
                          className="text-amber-400 hover:underline cursor-pointer"
                        >
                          Mark as {c.status === 'Resolved' ? 'Pending' : 'Resolved'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}