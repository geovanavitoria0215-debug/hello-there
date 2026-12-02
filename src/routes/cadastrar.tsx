import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ImagePlus, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  ITEM_CATEGORIES,
  createItemSchema,
  getTodayIsoDate,
  validateImageFile,
  type ItemCategory,
} from "@/lib/lost-found";

export const Route = createFileRoute("/cadastrar")({
  head: () => ({
    meta: [
      { title: "Cadastrar Objeto Encontrado — Encontrei na Escola" },
      {
        name: "description",
        content: "Cadastre um objeto encontrado na escola com foto, categoria, local e data.",
      },
      { property: "og:title", content: "Cadastrar Objeto Encontrado — Encontrei na Escola" },
      {
        property: "og:description",
        content: "Ajude um colega a recuperar seu item cadastrando o objeto encontrado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CadastrarPage,
});

function CadastrarPage() {
  const { user, isProfessor, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ItemCategory>("materiais");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [foundDate, setFoundDate] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFoundDate(getTodayIsoDate());
  }, []);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    const err = validateImageFile(file);
    if (err) {
      setFormError(err);
      e.target.value = "";
      return;
    }
    setFormError(null);
    setPhotoFile(file);
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    const parsed = createItemSchema.safeParse({
      title,
      category,
      description,
      location,
      found_date: foundDate,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Revise os campos do formulário.");
      return;
    }

    setSubmitting(true);
    try {
      let photoPath: string | null = null;
      if (photoFile) {
        const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
        const objectKey = `${user.id}/${crypto.randomUUID()}.${safeExt}`;
        const { error: uploadError } = await supabase.storage
          .from("item-photos")
          .upload(objectKey, photoFile, { contentType: photoFile.type, upsert: false });
        if (uploadError) {
          setFormError("Não foi possível enviar a foto. Tente outra imagem ou tente novamente.");
          return;
        }
        photoPath = objectKey;
      }

      const { error: insertError } = await supabase.from("items").insert({
        title: parsed.data.title,
        category: parsed.data.category,
        description: parsed.data.description,
        location: parsed.data.location,
        found_date: parsed.data.found_date,
        photo_path: photoPath,
        reporter_id: user.id,
      });

      if (insertError) {
        setFormError("Não foi possível salvar o cadastro. Verifique os dados e tente novamente.");
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["public-items"] });
      await queryClient.invalidateQueries({ queryKey: ["my-account"] });

      toast.success(
        isProfessor
          ? "Objeto cadastrado e publicado na vitrine!"
          : "Objeto cadastrado! Ele será publicado após a aprovação da administração.",
      );
      await navigate({ to: "/minha-conta" });
    } finally {
      setSubmitting(false);
    }
  }

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-xs">
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Entre para cadastrar um objeto
          </h1>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Alunos, professores e funcionários podem registrar objetos encontrados na escola após
            acessar sua conta.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/auth" search={{ redirect: "/cadastrar" }}>
                Entrar ou criar conta
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="font-display text-3xl font-extrabold text-foreground">
        Cadastrar objeto encontrado
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {isProfessor
          ? "Como professor ou administrador, seu anúncio é publicado imediatamente na lista de objetos."
          : "Seu registro será revisado pela administração antes de ficar visível para todos os estudantes."}
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8"
      >
        <div className="space-y-2">
          <Label htmlFor="item-photo">Foto do objeto (opcional, JPG/PNG/WebP até 5 MB)</Label>
          <label
            htmlFor="item-photo"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-secondary/40 p-5 text-center transition-colors hover:border-primary/60"
          >
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Pré-visualização do objeto"
                className="max-h-56 rounded-lg object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <ImagePlus className="h-8 w-8 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  Clique para escolher uma foto
                </span>
                <span className="text-xs">Ajuda o dono a reconhecer o item mais rápido</span>
              </div>
            )}
            <input
              id="item-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="item-title">Nome do objeto</Label>
            <Input
              id="item-title"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Garrafa térmica azul"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-category">Categoria</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as ItemCategory)}>
              <SelectTrigger id="item-category">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {ITEM_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="item-location">Local onde foi encontrado</Label>
            <Input
              id="item-location"
              required
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: Quadra, Biblioteca, Sala 8A"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-date">Data em que foi encontrado</Label>
            <Input
              id="item-date"
              type="date"
              required
              max={getTodayIsoDate()}
              value={foundDate}
              onChange={(e) => setFoundDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="item-description">Descrição</Label>
          <Textarea
            id="item-description"
            required
            rows={4}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva cor, tamanho e características gerais (evite escrever nomes completos ou dados pessoais)."
          />
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-brand/25 bg-emerald-soft/60 p-3 text-xs text-emerald-ink">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Para proteger a privacidade dos alunos, não inclua telefones, endereços ou documentos na
            descrição ou na foto.
          </span>
        </div>

        {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button type="button" variant="outline" asChild>
            <Link to="/objetos" search={{ q: undefined, categoria: undefined, status: undefined }}>
              Cancelar
            </Link>
          </Button>
          <Button type="submit" disabled={submitting}>
            <Upload className="mr-2 h-4 w-4" />
            {submitting ? "Salvando..." : "Enviar objeto"}
          </Button>
        </div>
      </form>
    </div>
  );
}