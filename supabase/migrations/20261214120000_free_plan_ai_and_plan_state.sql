-- Two changes:
--   * The free plan gets Scriptural AI: 500 requests a month, answered only by the
--     low-cost Gemini model (ai-complete picks it), and capped at $1 a month.
--   * The app read church_subscriptions.stripe_subscription_id to tell a paid plan
--     from a comped one, but members lost that column in 20261126110000, so the
--     Plan view failed for everyone. church_plan_state answers members with the
--     plan, its status and whether it is billed, and never the Stripe ids.

create or replace function public.church_limits_internal(target uuid)
returns table (plan text, max_members integer, max_songs integer, media_bytes bigint, ai_requests integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    with current_plan as (
        select case
            when s.plan <> 'free' and s.status in ('active', 'trialing', 'past_due') then s.plan
            else 'free'
        end as plan
        from (select target as church_id) c
        left join public.church_subscriptions s on s.church_id = c.church_id
    )
    select p.plan,
           case p.plan when 'multi_campus' then 50 when 'church' then 10 else 3 end,
           case p.plan when 'free' then 500 else null end,
           case p.plan when 'multi_campus' then 107374182400 when 'church' then 26843545600 else 1073741824 end,
           case p.plan when 'multi_campus' then 5000 when 'church' then 1000 else 500 end
    from current_plan p
$$;
revoke execute on function public.church_limits_internal(uuid) from public, anon, authenticated;
grant execute on function public.church_limits_internal(uuid) to service_role;

create or replace function public.ai_budget_micros(plan text)
returns bigint language sql immutable set search_path = public, pg_temp
as $$ select case plan when 'multi_campus' then 25000000 when 'church' then 6000000 else 1000000 end::bigint $$;
revoke execute on function public.ai_budget_micros(text) from public, anon, authenticated;

create or replace function public.church_plan_state(target uuid)
returns table (plan text, max_members integer, status text, billed boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select l.plan, l.max_members, s.status, coalesce(s.stripe_subscription_id is not null, false)
    from public.church_limits_internal(target) l
    left join public.church_subscriptions s on s.church_id = target
    where public.has_church_role(target, array['owner', 'admin', 'editor', 'viewer'])
       or public.is_platform_admin()
$$;
revoke execute on function public.church_plan_state(uuid) from public, anon;
grant execute on function public.church_plan_state(uuid) to authenticated, service_role;
