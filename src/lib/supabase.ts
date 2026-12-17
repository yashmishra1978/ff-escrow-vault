import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vofcpvecnxcqbbtnhqfy.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_7gE55ZGNzxRhTQEjA0aVIA_SV9U0q_i';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
