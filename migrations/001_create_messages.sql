create table if not exists audio_blobs (
  id text primary key,
  stage text not null,
  mime_type text not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  stage text not null,
  client_message_id text not null,
  share_token text not null,
  sender_secret_hash text not null,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  language text not null,
  mode text not null,
  status text not null,
  original_audio_id text not null,
  original_mime text not null,
  original_duration_ms integer,
  transcript text,
  translation text,
  spoken_audio_id text,
  spoken_mime text,
  spoken_duration_ms integer,
  spoken_source text,
  reply_id text,
  reply_created_at timestamptz,
  reply_audio_id text,
  reply_mime text,
  reply_duration_ms integer,
  reply_transcript text,
  reply_translation_en text,
  reply_summary text,
  reply_questions jsonb,
  reply_summary_note text,
  reply_source text,
  unique (stage, client_message_id),
  unique (stage, share_token)
);

create table if not exists usage_limits (
  stage text not null,
  bucket text not null,
  count integer not null,
  reset_at timestamptz not null,
  primary key (stage, bucket)
);

create table if not exists app_owner (
  stage text primary key,
  owner_sub text not null,
  claimed_at timestamptz not null
);

create table if not exists self_tests (
  id text primary key,
  stage text not null,
  started_at timestamptz not null,
  finished_at timestamptz,
  mode text not null,
  result jsonb not null
);

create index if not exists messages_expires_at_idx on messages (expires_at);
create index if not exists self_tests_stage_started_idx on self_tests (stage, started_at desc);
