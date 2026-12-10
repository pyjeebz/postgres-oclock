-- The room is 3 rows × 7 columns = 21 zones. Row 0 is the back row.
delete from public.room_tables where zone > 0;
insert into public.room_tables (zone, row, col)
select z, (z - 1) / 7, (z - 1) % 7 from generate_series(1, 21) z;
