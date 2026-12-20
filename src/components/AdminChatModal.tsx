'use client';

import React, { useEffect, useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

interface ChatMsg {
  id: string;
  user_id: string;
  user_email: string | null;
  sender_role: 'user' | 'admin';
  message: string;
  created_at: string;
}

export default function AdminChatModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user;
      if (!u) return;
      setUserId(u.id);
      setUserEmail(u.email ?? null);
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', u.id)
        .maybeSingle();
      setIsAdmin(prof?.role === 'admin');
    });
  }, [open]);

  const loadMessages = async () => {
    if (!userId) return;
    let query = supabase
      .from('admin_chats')
      .select('*')
      .order('created_at', { ascending: true });
    if (!isAdmin) {
      query = query.eq('user_id', userId);
    }
    const { data } = await query;
    if (data) {
      setMessages(data as ChatMsg[]);
      if (isAdmin && !selectedUserId && data.length > 0) {
        setSelectedUserId(data[data.length - 1].user_id);
      }
    }
  };

  useEffect(() => {
    if (!open || !userId) return;
    loadMessages();
    const timer = setInterval(loadMessages, 4000);
    return () => clearInterval(timer);
  }, [open, userId, isAdmin]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, selectedUserId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !userId) return;
    const targetUser = isAdmin ? selectedUserId : userId;
    if (!targetUser) return;

    setSending(true);
    await supabase.from('admin_chats').insert({
      user_id: targetUser,
      user_email: isAdmin ? null : userEmail,
      sender_role: isAdmin ? 'admin' : 'user',
      message: clean,
    });
    setText('');
    setSending(false);
    loadMessages();
  };

  if (!open) return null;

  const uniqueUsers = Array.from(
    new Map(
      messages.map((m) => [m.user_id, m.user_email || m.user_id.slice(0, 8)])
    ).entries()
  );

  const activeMessages = isAdmin
    ? messages.filter((m) => m.user_id === selectedUserId)
    : messages;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 text-white shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-amber-400">
              {isAdmin ? 'Admin Support Inbox' : 'Chat with Admin'}
            </h2>
            <p className="text-xs text-zinc-400">
              Direct help for IDs, Escrow & Deals
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            ✕
          </button>
        </div>

        {/* Direct WhatsApp Banner */}
        <div className="flex items-center justify-between gap-3 bg-emerald-950/40 border-b border-emerald-500/20 px-5 py-3">
          <div className="text-xs text-emerald-200">
            Want instant reply? Contact Admin directly on WhatsApp.
          </div>
          <a
            href="https://wa.me/918667280845?text=Hi%20YashMishra%20Admin%2C%20I%20need%20help%20regarding%20yashmishra.shop"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400 transition"
          >
            WhatsApp Admin
          </a>
        </div>

        {/* Admin User Switcher */}
        {isAdmin && uniqueUsers.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-b border-zinc-800 px-4 py-2 bg-zinc-900/50">
            {uniqueUsers.map(([uid, label]) => (
              <button
                key={uid}
                onClick={() => setSelectedUserId(uid)}
                className={shrink-0 rounded-full px-3 py-1 text-xs border }
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px]">
          {!userId ? (
            <div className="text-center text-sm text-zinc-400 py-10">
              Please login to chat on the website, or click{' '}
              <span className="text-emerald-400 font-medium">WhatsApp Admin</span> above.
            </div>
          ) : activeMessages.length === 0 ? (
            <div className="text-center text-sm text-zinc-500 py-10">
              No messages yet. Say hi to start chatting!
            </div>
          ) : (
            activeMessages.map((m) => {
              const mine = isAdmin ? m.sender_role === 'admin' : m.sender_role === 'user';
              return (
                <div
                  key={m.id}
                  className={lex }
                >
                  <div
                    className={max-w-[80%] rounded-xl px-3.5 py-2 text-sm }
                  >
                    <div className="text-[10px] opacity-70 mb-0.5">
                      {m.sender_role === 'admin' ? 'Admin' : m.user_email || 'User'}
                    </div>
                    <div>{m.message}</div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        {userId && (
          <form
            onSubmit={sendMessage}
            className="flex gap-2 border-t border-zinc-800 p-3 bg-zinc-900/60"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isAdmin ? 'Reply to user...' : 'Type your message to Admin...'}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
            >
              Send
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
