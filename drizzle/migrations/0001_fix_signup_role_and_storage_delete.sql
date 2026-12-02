CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), ''), 80))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'aluno')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END $$;

CREATE POLICY "Owner or admin delete item photos" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'item-photos' AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR (select public.has_role((select auth.uid()), 'admin'))
    )
  );

INSERT INTO public.items (title, description, category, location, found_date, photo_path, status, approved) VALUES
('Caderno espiral capa azul', 'Caderno universitário de 10 matérias encontrado embaixo da carteira.', 'materiais', 'Sala 204', '2026-11-30', '/images/items/estojo-azul.jpg', 'disponivel', false);