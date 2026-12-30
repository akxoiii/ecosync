-- EcoSync — PostgreSQL schema for Supabase (free tier)
-- Run in Supabase Dashboard -> SQL Editor, then paste your Project URL and
-- anon public key into js/config.js. EcoSync then syncs all devices.

create table if not exists participants (
  id          text primary key,              -- INS-1001 / COL-2001 / REC-3001
  kind        text not null check (kind in ('institution','collector','recycler')),
  name        text not null,
  type        text,
  address     text,
  contact     text,
  email       text,
  phone       text,
  created_at  timestamptz not null default now()
);

create table if not exists journeys (
  id             text primary key,           -- REQ-1001
  category       text not null check (category in ('Organic','Plastic','Paper','Metal','E-waste','Other')),
  estimated_kg   numeric not null check (estimated_kg >= 0),
  actual_kg      numeric check (actual_kg >= 0),
  recovered_kg   numeric check (recovered_kg >= 0),
  stage          int not null default 1 check (stage between 1 and 8),
  institution_id text references participants(id),
  collector_id   text references participants(id),
  recycler_id    text references participants(id),
  location       text,
  waste_date     date,
  notes          text,
  method         text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists journey_events (
  id         bigint generated always as identity primary key,
  journey_id text not null references journeys(id) on delete cascade,
  stage      int not null check (stage between 1 and 8),
  label      text not null,
  actor      text not null,                  -- Institution / Collector / Recycler / Admin
  created_at timestamptz not null default now()
);

create index if not exists idx_journeys_stage on journeys(stage);
create index if not exists idx_journeys_institution on journeys(institution_id);
create index if not exists idx_events_journey on journey_events(journey_id);

-- Row Level Security: enabled, with open policies so the web app's anon key
-- can read/write. This suits a single trusted institution running its own
-- EcoSync. Before opening it to the public, replace these with per-user
-- policies tied to Supabase Auth.
alter table participants enable row level security;
alter table journeys enable row level security;
alter table journey_events enable row level security;

drop policy if exists "ecosync anon all" on participants;
drop policy if exists "ecosync anon all" on journeys;
drop policy if exists "ecosync anon all" on journey_events;

create policy "ecosync anon all" on participants
  for all to anon, authenticated using (true) with check (true);
create policy "ecosync anon all" on journeys
  for all to anon, authenticated using (true) with check (true);
create policy "ecosync anon all" on journey_events
  for all to anon, authenticated using (true) with check (true);

-- Optional seed: initial editable participants (EcoSync also uploads its
-- seed data automatically on first connection if the tables are empty).
insert into participants (id,kind,name,type,address,email) values
  ('INS-1001','institution','Acharya Institute of Technology','College','Soladevanahalli, Bengaluru, Karnataka 560107','institution@acharya.edu.in'),
  ('COL-2001','collector','EcoHaul Logistics','Logistics Company','Bengaluru North','collector@ecohaul.com'),
  ('REC-3001','recycler','ReGen Materials','Recycling Facility','Industrial Estate, Bengaluru','recycler@regen.com')
on conflict (id) do nothing;
