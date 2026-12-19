insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scans', 'scans', false, 8388608, array['image/jpeg'])
on conflict (id) do nothing;
