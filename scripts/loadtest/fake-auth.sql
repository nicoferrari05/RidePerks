-- Load test: the pieces of Supabase Auth (GoTrue) our server calls, as SQL
-- the local gateway reaches through PostgREST (schema lt_auth, service
-- role only). Passwords are bcrypt with cost 10, like GoTrue, so signing in
-- costs what it costs in production.
create schema lt_auth;
grant usage on schema lt_auth to service_role;

create function lt_auth.user_json(u auth.users) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', u.id, 'aud', 'authenticated', 'role', 'authenticated', 'email', u.email,
    'email_confirmed_at', u.created_at, 'user_metadata', u.raw_user_meta_data,
    'app_metadata', u.raw_app_meta_data || '{"provider":"email","providers":["email"]}',
    'banned_until', u.banned_until, 'last_sign_in_at', u.last_sign_in_at,
    'created_at', u.created_at, 'updated_at', u.created_at, 'identities', '[]'::jsonb)
$$;

create function lt_auth.new_refresh(p_user uuid) returns text language sql as $$
  insert into auth.refresh_tokens(token, user_id)
  values (encode(extensions.gen_random_bytes(24), 'hex'), p_user) returning token
$$;

create function lt_auth.sign_in(p_email text, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u auth.users;
begin
  select * into u from auth.users where email = lower(p_email);
  if u.id is null or u.encrypted_password is null
     or u.encrypted_password <> extensions.crypt(p_password, u.encrypted_password) then
    return null;
  end if;
  if u.banned_until is not null and u.banned_until > now() then return jsonb_build_object('banned', true); end if;
  update auth.users set last_sign_in_at = now() where id = u.id returning * into u;
  return jsonb_build_object('user', lt_auth.user_json(u), 'refresh_token', lt_auth.new_refresh(u.id));
end $$;

create function lt_auth.refresh(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid; u auth.users;
begin
  update auth.refresh_tokens set revoked = true where token = p_token and not revoked returning user_id into uid;
  if uid is null then return null; end if;
  select * into u from auth.users where id = uid;
  if u.banned_until is not null and u.banned_until > now() then return null; end if;
  return jsonb_build_object('user', lt_auth.user_json(u), 'refresh_token', lt_auth.new_refresh(u.id));
end $$;

create function lt_auth.get_user(p_id uuid) returns jsonb
language sql security definer set search_path = '' as $$
  select lt_auth.user_json(u) from auth.users u where id = p_id
$$;

create function lt_auth.create_user(p_email text, p_password text, p_meta jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u auth.users;
begin
  if exists (select 1 from auth.users where email = lower(p_email)) then return jsonb_build_object('exists', true); end if;
  insert into auth.users(email, encrypted_password, raw_user_meta_data)
  values (lower(p_email), extensions.crypt(p_password, extensions.gen_salt('bf', 10)), coalesce(p_meta, '{}'))
  returning * into u;
  return lt_auth.user_json(u);
end $$;

create function lt_auth.update_user(p_id uuid, p_body jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u auth.users;
begin
  update auth.users set
    encrypted_password = case when p_body ? 'password'
      then extensions.crypt(p_body->>'password', extensions.gen_salt('bf', 10)) else encrypted_password end,
    email = coalesce(lower(p_body->>'email'), email),
    raw_user_meta_data = case when p_body ? 'user_metadata'
      then jsonb_strip_nulls(raw_user_meta_data || (p_body->'user_metadata')) else raw_user_meta_data end,
    banned_until = case when p_body->>'ban_duration' = 'none' then null
      when p_body ? 'ban_duration' then now() + interval '100 years' else banned_until end
  where id = p_id returning * into u;
  if p_body ? 'ban_duration' and p_body->>'ban_duration' <> 'none' then
    update auth.refresh_tokens set revoked = true where user_id = p_id;
  end if;
  return case when u.id is null then null else lt_auth.user_json(u) end;
end $$;

create function lt_auth.delete_user(p_id uuid) returns boolean
language sql security definer set search_path = '' as $$
  delete from auth.users where id = p_id returning true
$$;

create function lt_auth.list_users(p_page int, p_per int) returns jsonb
language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(lt_auth.user_json(u) order by u.created_at), '[]')
  from (select * from auth.users order by created_at limit p_per offset (p_page - 1) * p_per) u
$$;

create function lt_auth.sign_out(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update auth.refresh_tokens set revoked = true where user_id = p_user
$$;

revoke all on all functions in schema lt_auth from public, anon, authenticated;
grant execute on all functions in schema lt_auth to service_role;
