-- VESTA MVP Database Schema
-- Run this in the Supabase SQL Editor before deploying

-- HOUSEHOLDS
CREATE TABLE households (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  telegram_group_id BIGINT UNIQUE,
  setup_complete BOOLEAN DEFAULT FALSE,
  tier TEXT DEFAULT 'hearth' CHECK (tier IN ('ember', 'hearth', 'village', 'care')),
  tier_active BOOLEAN DEFAULT TRUE,
  timezone TEXT DEFAULT 'Australia/Brisbane',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- MEMBERS
CREATE TABLE members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  telegram_user_id BIGINT UNIQUE,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'parent', 'member', 'child')),
  age_group TEXT CHECK (age_group IN ('adult', 'teen', 'child')),
  dietary_notes TEXT,
  allergies TEXT,
  invite_pending BOOLEAN DEFAULT FALSE,
  invite_name TEXT,
  is_active BOOLEAN DEFAULT TRUE,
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
  recurrence TEXT DEFAULT 'none' CHECK (recurrence IN ('none','daily','weekly','fortnightly','monthly')),
  sent BOOLEAN DEFAULT FALSE,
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
  purchased_at TIMESTAMPTZ,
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
  recurrence TEXT DEFAULT 'none' CHECK (recurrence IN ('none','daily','weekly','fortnightly','monthly','yearly')),
  category TEXT DEFAULT 'general',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- BILLS
CREATE TABLE bills (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount DECIMAL(10,2),
  due_date DATE,
  recurrence TEXT DEFAULT 'monthly',
  is_paid BOOLEAN DEFAULT FALSE,
  notify_days_before INTEGER DEFAULT 7,
  last_reminded TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CHORES
CREATE TABLE chores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES members(id),
  title TEXT NOT NULL,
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

-- CONVERSATION HISTORY (Claude context window — last 20 per household)
CREATE TABLE conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id UUID REFERENCES households(id) ON DELETE CASCADE,
  member_id UUID REFERENCES members(id),
  role TEXT CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE households ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopping_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE chores ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

-- Service role bypass (Railway server uses service role key — full access)
CREATE POLICY "service_role_all" ON households FOR ALL USING (true);
CREATE POLICY "service_role_all" ON members FOR ALL USING (true);
CREATE POLICY "service_role_all" ON reminders FOR ALL USING (true);
CREATE POLICY "service_role_all" ON shopping_items FOR ALL USING (true);
CREATE POLICY "service_role_all" ON events FOR ALL USING (true);
CREATE POLICY "service_role_all" ON bills FOR ALL USING (true);
CREATE POLICY "service_role_all" ON chores FOR ALL USING (true);
CREATE POLICY "service_role_all" ON medications FOR ALL USING (true);
CREATE POLICY "service_role_all" ON conversations FOR ALL USING (true);
