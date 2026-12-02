DROP POLICY IF EXISTS "Anyone read item photos" ON storage.objects;

CREATE POLICY "Owner or admin read item photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'item-photos' AND (
      owner_id = (select auth.uid())::text
      OR (select public.has_role((select auth.uid()), 'admin'))
    )
  );