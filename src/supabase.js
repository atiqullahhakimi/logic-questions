// src/supabase.js
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = 'https://iwgkltoorptyytdbibaz.supabase.co'      // ← اینجا URL خودت
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3Z2tsdG9vcnB0eXl0ZGJpYmF6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2MTg2MDksImV4cCI6MjA3MzE5NDYwOX0.oGX9l69VcNj9Y_LHDsY4s3rqKcZOctBJuO2CsjG3nqM'             // ← اینجا anon key خودت

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
