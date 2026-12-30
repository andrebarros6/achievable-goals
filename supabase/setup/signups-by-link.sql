-- Which post or link brought each new account. Run in the SQL editor.
-- Tag links like this: https://northstep.barrosbuilds.com/?utm_source=linkedin&utm_medium=post&utm_campaign=northstep-launch
-- "(no tags)" means a plain link, or someone who came back later without the tagged link.
select coalesce(raw_user_meta_data->>'utm_source', '(no tags)') as source,
       coalesce(raw_user_meta_data->>'utm_medium', '') as medium,
       coalesce(raw_user_meta_data->>'utm_campaign', '') as campaign,
       count(*) as asked_for_a_code,
       count(email_confirmed_at) as signed_up,
       min(created_at)::date as first_day,
       max(created_at)::date as last_day
from auth.users
group by 1, 2, 3
order by signed_up desc, asked_for_a_code desc;
