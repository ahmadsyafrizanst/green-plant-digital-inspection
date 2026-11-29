-- Contoh data referensi. Jalankan setelah schema.sql.
insert into public.teams (team_code, team_name) values
('A', 'Tim A'), ('B', 'Tim B'), ('C', 'Tim C'), ('D', 'Tim D')
on conflict (team_code) do nothing;

insert into public.shifts (shift_code, shift_name, start_time, end_time) values
('S1', 'Shift 1', '07:30', '16:00'),
('S2', 'Shift 2', '16:00', '24:00'),
('S3', 'Shift 3', '00:00', '07:30')
on conflict (shift_code) do nothing;

insert into public.inspection_areas (area_code, area_name) values
('AREA-CRUSHER', 'Area Crusher'),
('AREA-CONVEYOR', 'Area Conveyor'),
('AREA-KNEADER', 'Area Kneader')
on conflict (area_code) do nothing;

-- Contoh checkpoint dengan QR token acak otomatis.
insert into public.checkpoints (area_id, checkpoint_code, checkpoint_name, instruction)
select id, 'GP-001', 'Crusher 1', 'Periksa kondisi motor, bearing, dan kebersihan area.'
from public.inspection_areas where area_code = 'AREA-CRUSHER'
on conflict (checkpoint_code) do nothing;

insert into public.inspection_items (checkpoint_id, item_code, item_name, sort_order)
select id, 'MOTOR', 'Kondisi motor penggerak', 1 from public.checkpoints where checkpoint_code = 'GP-001'
union all
select id, 'BEARING', 'Kondisi bearing', 2 from public.checkpoints where checkpoint_code = 'GP-001'
union all
select id, 'CONVEYOR', 'Kondisi conveyor', 3 from public.checkpoints where checkpoint_code = 'GP-001'
union all
select id, 'LUBRICATION', 'Kondisi pelumasan', 4 from public.checkpoints where checkpoint_code = 'GP-001'
union all
select id, 'CLEANLINESS', 'Kondisi kebersihan area', 5 from public.checkpoints where checkpoint_code = 'GP-001';
