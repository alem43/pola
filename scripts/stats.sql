select date_trunc('week', created_at)::date as week, count(*) as groups
from groups group by 1 order by 1 desc limit 12;

select round(avg(n), 2) as avg_people, percentile_cont(0.5) within group (order by n) as median_people
from (select group_id, count(*) as n from members group by group_id) t;

select
  count(*) filter (where n = 0) as empty,
  count(*) filter (where n between 1 and 4) as tried,
  count(*) filter (where n >= 5) as real_use
from (
  select g.id, count(e.id) as n
  from groups g left join expenses e on e.group_id = g.id and e.type = 'expense' and e.deleted_at is null
  group by g.id
) t;

select round(100.0 * count(*) filter (where last_activity_at >= created_at + interval '7 days') / nullif(count(*), 0), 1) as pct_active_after_7d
from groups where created_at < now() - interval '7 days';

select
  (select count(*) from processed_events where key like 'order.paid:%') as passes_sold,
  (select count(*) from (select group_id from expenses where type = 'expense' and deleted_at is null group by group_id having count(*) >= 5) t) as groups_5plus;
