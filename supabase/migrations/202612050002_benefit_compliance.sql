-- Normas de cumplimiento (issue #51, December 3, 2026): a business must tick
-- the compliance checkbox before a benefit (new or changed) goes to
-- RidePerks for approval. The checkbox ties the benefit to the merchant
-- agreement (Contrato de Afiliación) and to the rules published at
-- /normas-comercios (lib/platform/compliance.ts).
--
--  * rp_benefit_revisions.compliance_version / compliance_accepted_at:
--    which version of the rules was accepted, and when. Who accepted it is
--    the proposal's created_by.
--  * A trigger refuses to send a proposal for approval (status 'pending')
--    without them, whatever path writes it. Drafts don't need them, and
--    proposals already pending before this migration stay as they are.
--
-- Additive and idempotent. Apply before deploying the code that writes it.
begin;

alter table public.rp_benefit_revisions
  add column if not exists compliance_version text
    check (compliance_version is null or compliance_version ~ '^[0-9]+(\.[0-9]+)*$'),
  add column if not exists compliance_accepted_at timestamptz;

create or replace function public.rp_require_compliance() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='pending'
    and (tg_op='INSERT' or old.status is distinct from 'pending')
    and (new.compliance_version is null or new.compliance_accepted_at is null) then
  raise exception 'Marca la casilla de las Normas de cumplimiento para enviar el beneficio a aprobación.';
 end if;
 return new;
end; $$;
revoke all on function public.rp_require_compliance() from public,anon,authenticated;

drop trigger if exists rp_benefit_revision_compliance on public.rp_benefit_revisions;
create trigger rp_benefit_revision_compliance
 before insert or update of status on public.rp_benefit_revisions
 for each row execute function public.rp_require_compliance();

commit;
