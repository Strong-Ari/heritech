-- Schéma HeriTech (PostgreSQL / Supabase). Idempotent : peut être rejoué sans risque.
-- L'API se connecte avec le rôle postgres (qui contourne la RLS). La RLS est activée SANS politique :
-- la clé publique de Supabase (anon) ne peut donc rien lire ni écrire directement dans ces tables.

create table if not exists public.info (k text primary key, v text not null);
create sequence if not exists public.sync_seq;

create table if not exists public.users (
  id serial primary key,
  username text not null unique,
  name text not null,
  team text,
  role text not null check (role in ('geologue','superviseur','communication','admin')),
  pw_salt text not null,
  pw_hash text not null
);
create table if not exists public.sessions (
  token text primary key,
  user_id integer not null references public.users(id) on delete cascade,
  created_at text not null
);

create table if not exists public.sites (id text primary key, data jsonb not null);
create table if not exists public.missions (id text primary key, data jsonb not null);

-- Une ligne par fiche (dernière version). data = fiche complète telle que la tablette l'a envoyée.
create table if not exists public.geo_points (
  id text primary key,
  reference text not null,
  kind text not null,
  site_id text not null,
  team text not null,
  version integer not null,
  validation text not null default 'en_attente' check (validation in ('en_attente','validee','a_corriger')),
  supervisor_comment text,
  data jsonb not null,
  device_id text,
  received_at text not null,
  seq integer not null            -- curseur de synchro : augmente à chaque changement
);
create index if not exists geo_points_team on public.geo_points (team, seq);
create unique index if not exists geo_points_ref on public.geo_points (site_id, reference) where kind = 'prelevement';

create table if not exists public.audit_log (
  id text primary key,
  point_id text not null,
  action text not null,
  at text not null,
  device text,
  before text,
  after text,
  actor text
);
create index if not exists audit_point on public.audit_log (point_id);

create table if not exists public.villages (id text primary key, data jsonb not null);
create table if not exists public.campaigns (id text primary key, data jsonb not null, updated_at text not null);
create table if not exists public.posts (id text primary key, data jsonb not null, updated_at text not null);
-- Relais communautaires : chef, présidents d'associations… par localité (numéro WhatsApp).
create table if not exists public.contacts (id text primary key, data jsonb not null, updated_at text not null);
-- Page Facebook et compte Instagram de LEA, connectés par « Se connecter avec Facebook ». data.token : jeton de la page (jamais renvoyé au navigateur).
create table if not exists public.social_accounts (id text primary key, data jsonb not null, updated_at text not null);
-- Affiche ou vidéo de chaque publication, créée au siège et publiée par le serveur. token : adresse publique lue par Instagram.
create table if not exists public.post_media (post_id text primary key, token text not null unique, mime text not null, bytes bytea not null, created_at text not null);
create table if not exists public.activity (id text primary key, at text not null, who text not null, what text not null);
create index if not exists activity_at on public.activity (at desc);

create table if not exists public.reports (
  id serial primary key,
  tracking_no text not null unique,
  village text not null,
  reporter_name text,
  reporter_phone text,
  message text not null,
  status text not null default 'nouveau',
  created_at text not null
);

alter table public.info enable row level security;
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.sites enable row level security;
alter table public.missions enable row level security;
alter table public.geo_points enable row level security;
alter table public.audit_log enable row level security;
alter table public.villages enable row level security;
alter table public.campaigns enable row level security;
alter table public.posts enable row level security;
alter table public.activity enable row level security;
alter table public.reports enable row level security;
alter table public.contacts enable row level security;
alter table public.social_accounts enable row level security;
alter table public.post_media enable row level security;
