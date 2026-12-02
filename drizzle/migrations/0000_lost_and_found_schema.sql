CREATE TYPE public.app_role AS ENUM ('admin', 'professor', 'aluno');
CREATE TYPE public.item_category AS ENUM ('materiais', 'roupas', 'garrafas', 'acessorios', 'eletronicos', 'outros');
CREATE TYPE public.item_status AS ENUM ('disponivel', 'aguardando_retirada', 'devolvido');
CREATE TYPE public.claim_status AS ENUM ('pendente', 'aprovada', 'recusada');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Own or admin read profiles" ON public.profiles FOR SELECT TO authenticated
  USING ((select auth.uid()) = id OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Own update profile" ON public.profiles FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);
CREATE POLICY "Own or admin read roles" ON public.user_roles FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin insert roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin update roles" ON public.user_roles FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete roles" ON public.user_roles FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), ''), 80));
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'aluno');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 80),
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 500),
  category public.item_category NOT NULL,
  location text NOT NULL CHECK (char_length(location) BETWEEN 2 AND 100),
  found_date date NOT NULL,
  photo_path text,
  status public.item_status NOT NULL DEFAULT 'disponivel',
  approved boolean NOT NULL DEFAULT false,
  reporter_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.items TO authenticated;
GRANT ALL ON public.items TO service_role;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
CREATE INDEX items_reporter_idx ON public.items (reporter_id, created_at DESC);
CREATE INDEX items_approved_idx ON public.items (approved, created_at DESC);

CREATE POLICY "Public read approved items" ON public.items FOR SELECT TO anon USING (approved);
CREATE POLICY "Auth read items" ON public.items FOR SELECT TO authenticated
  USING (approved OR reporter_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Auth insert own items" ON public.items FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (select auth.uid()));
CREATE POLICY "Admin update items" ON public.items FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete items" ON public.items FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.items_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.status := 'disponivel';
    NEW.approved := public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'professor');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER items_before_insert BEFORE INSERT ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.items_before_insert();

CREATE TABLE public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  requester_id uuid NOT NULL,
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 500),
  status public.claim_status NOT NULL DEFAULT 'pendente',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.claims TO authenticated;
GRANT ALL ON public.claims TO service_role;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
CREATE INDEX claims_requester_idx ON public.claims (requester_id, created_at DESC);
CREATE INDEX claims_item_idx ON public.claims (item_id);

CREATE POLICY "Own or admin read claims" ON public.claims FOR SELECT TO authenticated
  USING (requester_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Insert own claims" ON public.claims FOR INSERT TO authenticated
  WITH CHECK (requester_id = (select auth.uid()) AND status = 'pendente');
CREATE POLICY "Admin update claims" ON public.claims FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admin delete claims" ON public.claims FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE POLICY "Anyone read item photos" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'item-photos');
CREATE POLICY "Auth upload own item photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

INSERT INTO public.items (title, description, category, location, found_date, photo_path, status, approved) VALUES
('Estojo azul com lápis de cor', 'Estojo de tecido azul-marinho com lápis de cor e uma régua de madeira.', 'materiais', 'Sala 7B', '2026-11-28', '/images/items/estojo-azul.jpg', 'disponivel', true),
('Moletom verde', 'Moletom de algodão verde, tamanho M, sem estampa.', 'roupas', 'Quadra poliesportiva', '2026-11-27', '/images/items/moletom-verde.jpg', 'disponivel', true),
('Garrafa térmica azul', 'Garrafa térmica de inox azul, sem adesivos.', 'garrafas', 'Refeitório', '2026-11-26', '/images/items/garrafa-termica.jpg', 'aguardando_retirada', true),
('Óculos de grau com estojo', 'Óculos de armação tartaruga com estojo cinza de tecido.', 'acessorios', 'Biblioteca', '2026-11-25', '/images/items/oculos-estojo.jpg', 'disponivel', true),
('Calculadora científica', 'Calculadora científica cinza-escuro, acompanhada de um pen drive prata.', 'eletronicos', 'Laboratório de Ciências', '2026-11-24', '/images/items/calculadora-cientifica.jpg', 'disponivel', true),
('Guarda-chuva azul', 'Guarda-chuva compacto azul-marinho com cabo de madeira.', 'outros', 'Portaria principal', '2026-11-20', '/images/items/guarda-chuva.jpg', 'devolvido', true);