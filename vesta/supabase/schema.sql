-- VESTA Database Schema
-- Run this in the Supabase SQL editor for your project
-- =====================================================

-- HOUSEHOLDS
CREATE TABLE households (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  telegram_group_id BIGINT UNIQUE,
  setup_complete BOOLEAN DEFAULT FALSE,
  tier TEXT DEFAULT 'hearth' CHECK (tier IN ('ember', 'hearth', 'village', 'care')),
  timezone TEXT DEFAULT 'Australia/Brisbane',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- MEMBERS
CREATE TABLE members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  telegram_user_id BIGINT UNIQUE,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'parent', 'member', 'child', 'carer')),
  age_group TEXT CHECK (age_group IN ('adult', 'teen', 'child', 'elderly')),
  dietary_notes TEXT,
  medical_notes TEXT,
  blood_type TEXT,
  allergies TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CALENDAR EVENTS
CREATE TABLE events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  event_time TIME,
  end_time TIME,
  recurrence TEXT CHECK (recurrence IN ('none','daily','weekly','fortnightly','monthly','yearly')) DEFAULT 'none',
  category TEXT DEFAULT 'general',
  reminder_sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SHOPPING LIST
CREATE TABLE shopping_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  added_by UUID REFERENCES members(id),
  item TEXT NOT NULL,
  quantity TEXT,
  category TEXT DEFAULT 'general',
  is_purchased BOOLEAN DEFAULT FALSE,
  purchased_by UUID REFERENCES members(id),
  purchased_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- BILLS & SUBSCRIPTIONS
CREATE TABLE bills (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount DECIMAL(10,2),
  due_date DATE,
  recurrence TEXT DEFAULT 'monthly',
  category TEXT DEFAULT 'bill',
  is_paid BOOLEAN DEFAULT FALSE,
  notify_days_before INTEGER DEFAULT 7,
  last_reminded TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- REMINDERS
CREATE TABLE reminders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  title TEXT NOT NULL,
  body TEXT,
  remind_at TIMESTAMPTZ NOT NULL,
  recurrence TEXT DEFAULT 'none',
  sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CHORES
CREATE TABLE chores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES members(id),
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  recurrence TEXT DEFAULT 'weekly',
  is_complete BOOLEAN DEFAULT FALSE,
  pocket_money_amount DECIMAL(6,2) DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- MEDICATIONS
CREATE TABLE medications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  name TEXT NOT NULL,
  dosage TEXT,
  frequency TEXT,
  next_dose TIMESTAMPTZ,
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DOCUMENTS (vault)
CREATE TABLE documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  title TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  file_url TEXT,
  notes TEXT,
  expiry_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CONVERSATION HISTORY (for Claude context)
CREATE TABLE conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  role TEXT CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- Enable Row Level Security on all tables
-- =====================================================
ALTER TABLE households ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopping_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE chores ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- Service role bypass policies (for server-side access)
-- The VESTA backend uses the service role key which
-- bypasses RLS automatically — no policies needed for
-- server access. These are here for future client-side use.
-- =====================================================
