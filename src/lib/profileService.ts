import { supabase } from './supabase';

export interface PublicProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at?: string;
}

export interface PrivateUserDetails {
  id: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  discord: string | null;
  city: string | null;
  upi_id: string | null;
  role?: 'user' | 'admin';
}

export interface MarketplaceListing {
  id: string;
  title?: string;
  price?: number | string;
  status?: string;
  seller_id?: string;
  buyer_id?: string;
  created_at?: string;
}

export async function getUserProfileBundle(profileId: string) {
  const { data: publicProfile, error: pubError } = await supabase
    .from('public_profiles')
    .select('*')
    .eq('id', profileId)
    .single();

  if (pubError) throw pubError;

  const { data: userListings, error: listError } = await supabase
    .from('listings')
    .select('*')
    .or(`seller_id.eq.${profileId},buyer_id.eq.${profileId}`)
    .order('created_at', { ascending: false });

  const allItems = (userListings || []) as MarketplaceListing[];
  const uploaded = allItems.filter((item) => item.seller_id === profileId);
  const sold = uploaded.filter((item) => item.status === 'sold');
  const bought = allItems.filter(
    (item) => item.buyer_id === profileId && item.status === 'sold'
  );

  const { data: privateDetails } = await supabase
    .from('private_user_details')
    .select('*')
    .eq('id', profileId)
    .maybeSingle();

  return {
    publicProfile: publicProfile as PublicProfile,
    privateDetails: (privateDetails as PrivateUserDetails | null) ?? null,
    uploaded,
    sold,
    bought,
    listError,
  };
}

export async function uploadAvatarLogo(userId: string, file: File): Promise<string> {
  const fileExt = file.name.split('.').pop() || 'png';
  const filePath = `${userId}/logo-${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function updatePublicProfile(
  profileId: string,
  payload: { full_name: string; bio: string; avatar_url: string }
) {
  const { error } = await supabase
    .from('public_profiles')
    .update({
      full_name: payload.full_name,
      bio: payload.bio,
      avatar_url: payload.avatar_url,
      updated_at: new Date().toISOString(),
    })
    .eq('id', profileId);

  if (error) throw error;
}

export async function updatePrivateDetails(
  profileId: string,
  payload: {
    email: string;
    phone: string;
    whatsapp: string;
    instagram: string;
    discord: string;
    city: string;
    upi_id: string;
  }
) {
  const { error } = await supabase
    .from('private_user_details')
    .upsert({
      id: profileId,
      email: payload.email,
      phone: payload.phone,
      whatsapp: payload.whatsapp,
      instagram: payload.instagram,
      discord: payload.discord,
      city: payload.city,
      upi_id: payload.upi_id,
      updated_at: new Date().toISOString(),
    });

  if (error) throw error;
}


