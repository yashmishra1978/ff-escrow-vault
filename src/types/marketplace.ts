export interface Profile {
  id: string;
  email: string;
  username: string;
  avatar_url: string | null;
  role: 'user' | 'admin';
  created_at: string;
}

export interface Listing {
  id: string;
  seller_id: string;
  ff_uid: string;
  title: string;
  account_level: number;
  price: number;
  evo_guns: string[];
  bundles: string[];
  description: string | null;
  images: string[];
  status: 'pending' | 'approved' | 'rejected' | 'sold';
  rejection_reason: string | null;
  created_at: string;
  seller?: Profile;
}

export interface Deal {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  offer_amount: number;
  buyer_total: number;
  seller_payout: number;
  admin_commission: number;
  escrow_step: 1 | 2 | 3;
  status: 'pending_offer' | 'countered' | 'accepted' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
  listing?: Listing;
  buyer?: Profile;
  seller?: Profile;
}

export interface Message {
  id: string;
  deal_id: string;
  sender_id: string;
  sender_role: 'buyer' | 'seller' | 'admin';
  msg_type: 'text' | 'offer_card' | 'system';
  content: string;
  offer_meta?: {
    amount: number;
    buyer_total: number;
    seller_payout: number;
    status: string;
  } | null;
  created_at: string;
}