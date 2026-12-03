-- Messages from the portfolio's contact form. Only the edge function (service role) writes here;
-- nobody can read or write through the public API, so row level security is on with no policies.
create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  message text not null check (char_length(message) between 1 and 5000),
  ip_hash text
);

alter table public.contact_messages enable row level security;

create index if not exists contact_messages_ip_recent on public.contact_messages (ip_hash, created_at desc);
