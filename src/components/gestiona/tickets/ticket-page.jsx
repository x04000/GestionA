import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  MapPin,
  Plus,
  ReceiptText,
  Search,
  Tag,
  X,
} from "lucide-react";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  deleteEncryptedObject,
  getEncryptedObjects,
  saveEncryptedObject,
} from "../libs/idb";
import { formatDate, formatMoney } from "../subscriptions/format";
import StoreMapPicker from "./store-map-picker";

const defaultCategories = [
  { id: "cat-food", name: "Alimentación", color: "#16a34a" },
  { id: "cat-home", name: "Hogar", color: "#f97316" },
  { id: "cat-tech", name: "Tecnología", color: "#6366f1" },
  { id: "cat-fashion", name: "Ropa", color: "#db2777" },
  { id: "cat-health", name: "Salud", color: "#0891b2" },
  { id: "cat-other", name: "Otros", color: "#64748b" },
];

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas
          .getContext("2d")
          .drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function TicketFormDialog({
  open,
  onOpenChange,
  onSave,
  categories,
  onAddCategory,
  paymentMethods = [],
}) {
  const emptyTicket = () => ({
    name: "",
    amount: "",
    currency: "EUR",
    date: new Date().toISOString().slice(0, 10),
    categoryId: "cat-other",
    store: "",
    address: "",
    photo: "",
    location: null,
    notes: "",
    paymentMethodId: null,
  });
  const [ticket, setTicket] = useState(emptyTicket);
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState("#8b5cf6");
  const [categoryImage, setCategoryImage] = useState("");
  const [showCategory, setShowCategory] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const update = (field, value) =>
    setTicket((current) => ({ ...current, [field]: value }));

  const close = (next) => {
    if (!next) {
      setTicket(emptyTicket());
      setError("");
      setShowCategory(false);
    }
    onOpenChange(next);
  };

  const attachPhoto = async (file, field = "photo") => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("El archivo debe ser una imagen.");
      return;
    }
    if (file.size > 12_000_000) {
      setError("La foto debe pesar menos de 12 MB.");
      return;
    }
    try {
      update(field, await compressImage(file));
      setError("");
    } catch {
      setError("No se pudo procesar la imagen.");
    }
  };

  const chooseLocation = () => {
    if (!navigator.geolocation) {
      setError("Este navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        update("location", {
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        }),
      () =>
        setError(
          "No se pudo obtener la ubicación. Puedes añadir la tienda manualmente.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = async (event) => {
    event.preventDefault();
    if (!ticket.photo) {
      setError("Añade una foto del ticket para guardarlo.");
      return;
    }
    if (
      !ticket.name.trim() ||
      !Number.isFinite(Number(ticket.amount)) ||
      Number(ticket.amount) < 0
    ) {
      setError("Indica un nombre y un precio válido.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...ticket,
        id: crypto.randomUUID(),
        name: ticket.name.trim(),
        amount: Number(ticket.amount),
        createdAt: new Date().toISOString(),
      });
      close(false);
    } catch {
      setError("No se pudo guardar el ticket cifrado.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Guardar un ticket</DialogTitle>
          <DialogDescription>
            La foto y los detalles se cifran antes de guardarse en este
            dispositivo.
          </DialogDescription>
        </DialogHeader>
        <form
          id="ticket-form"
          onSubmit={save}
          className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1"
        >
          <div className="grid gap-2">
            <Label htmlFor="ticket-photo">Foto del ticket</Label>
            <label
              htmlFor="ticket-photo"
              className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed bg-muted/20 text-sm text-muted-foreground hover:bg-muted/50"
            >
              {ticket.photo ? (
                <img
                  src={ticket.photo}
                  alt="Vista previa del ticket"
                  className="max-h-64 w-full object-contain"
                />
              ) : (
                <>
                  <Camera className="size-7" />
                  <span>Haz una foto o elige una imagen</span>
                  <span className="text-xs">
                    JPG, PNG o HEIC · se guarda comprimida
                  </span>
                </>
              )}
              <input
                id="ticket-photo"
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => attachPhoto(event.target.files?.[0])}
              />
            </label>
            {ticket.photo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => update("photo", "")}
              >
                <X className="size-4" />
                Quitar foto
              </Button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ticket-name">Concepto</Label>
              <Input
                id="ticket-name"
                placeholder="Compra semanal"
                value={ticket.name}
                onChange={(event) => update("name", event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ticket-amount">Precio</Label>
              <div className="flex gap-2">
                <Input
                  id="ticket-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={ticket.amount}
                  onChange={(event) => update("amount", event.target.value)}
                  required
                />
                <Select
                  value={ticket.currency}
                  onValueChange={(value) => update("currency", value)}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">EUR €</SelectItem>
                    <SelectItem value="USD">USD $</SelectItem>
                    <SelectItem value="GBP">GBP £</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ticket-date">Fecha de compra</Label>
              <Input
                id="ticket-date"
                type="date"
                value={ticket.date}
                onChange={(event) => update("date", event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label>Categoría</Label>
              <div className="flex gap-2">
                <Select
                  value={ticket.categoryId}
                  onValueChange={(value) => update("categoryId", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[...defaultCategories, ...categories].map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Añadir categoría"
                  onClick={() => setShowCategory((value) => !value)}
                >
                  <Plus />
                </Button>
              </div>
            </div>
          </div>
          {paymentMethods.length > 0 && (
            <div className="grid gap-2">
              <Label>
                Método de pago{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Select
                value={ticket.paymentMethodId || "none"}
                onValueChange={(value) =>
                  update("paymentMethodId", value === "none" ? null : value)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method.id} value={method.id}>
                      {method.name}
                      {method.last4 ? ` ···· ${method.last4}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {showCategory && (
            <div className="grid gap-3 rounded-xl border bg-muted/20 p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Tag className="size-4" />
                Nueva categoría
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_72px_auto]">
                <Input
                  placeholder="Nombre de categoría"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                />
                <Input
                  type="color"
                  className="h-9 p-1"
                  value={categoryColor}
                  onChange={(event) => setCategoryColor(event.target.value)}
                  aria-label="Color de categoría"
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!categoryName.trim()}
                  onClick={async () => {
                    const customCategory = {
                      id: `category:${crypto.randomUUID()}`,
                      recordType: "ticket-category",
                      name: categoryName.trim(),
                      color: categoryColor,
                      image: categoryImage,
                    };
                    await onAddCategory(customCategory);
                    update("categoryId", customCategory.id);
                    setCategoryName("");
                    setCategoryImage("");
                    setShowCategory(false);
                  }}
                >
                  Crear
                </Button>
              </div>
              <Label htmlFor="category-image">
                Imagen de categoría (opcional)
              </Label>
              <Input
                id="category-image"
                type="file"
                accept="image/*"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    try {
                      setCategoryImage(await compressImage(file));
                      setError("");
                    } catch {
                      setError("No se pudo procesar la imagen.");
                    }
                  }
                }}
              />
              {categoryImage && (
                <img
                  src={categoryImage}
                  alt="Vista previa de categoría"
                  className="size-10 rounded-lg object-cover"
                />
              )}
            </div>
          )}
          <div className="grid gap-3 rounded-xl border p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="ticket-store">Tienda (opcional)</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Nombre o dirección; puedes ubicarla en el mapa.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-2"
                onClick={chooseLocation}
              >
                <MapPin className="size-4" />
                Mi ubicación
              </Button>
            </div>
            <Input
              id="ticket-store"
              placeholder="Nombre de la tienda"
              value={ticket.store}
              onChange={(event) => update("store", event.target.value)}
            />
            <Input
              placeholder="Dirección (opcional)"
              value={ticket.address}
              onChange={(event) => update("address", event.target.value)}
            />
            <StoreMapPicker
              location={ticket.location}
              onChange={(location) => update("location", location)}
            />
            {ticket.location && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => update("location", null)}
              >
                Quitar ubicación del ticket
              </Button>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ticket-notes">Notas (opcional)</Label>
            <Input
              id="ticket-notes"
              placeholder="Garantía, devolución…"
              value={ticket.notes}
              onChange={(event) => update("notes", event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="ticket-form" disabled={saving}>
            {saving ? "Guardando cifrado…" : "Guardar ticket"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TicketPage({ encryptionKey }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const load = async () => {
    const values = await getEncryptedObjects("objetos", encryptionKey);
    setRecords(
      values.filter((record) =>
        ["ticket", "ticket-category", "payment-method"].includes(
          record.recordType,
        ),
      ),
    );
    setLoading(false);
  };
  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      getEncryptedObjects("objetos", encryptionKey)
        .then((values) => {
          if (!cancelled) {
            setRecords(
              values.filter((record) =>
                ["ticket", "ticket-category", "payment-method"].includes(
                  record.recordType,
                ),
              ),
            );
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setError("No se pudieron leer los tickets cifrados.");
            setLoading(false);
          }
        });
    refresh();
    window.addEventListener("gestiona-vault-updated", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("gestiona-vault-updated", refresh);
    };
  }, [encryptionKey]);
  const tickets = records.filter((record) => record.recordType === "ticket");
  const categories = records.filter(
    (record) => record.recordType === "ticket-category",
  );
  const paymentMethods = records.filter(
    (record) => record.recordType === "payment-method",
  );
  const visible = useMemo(
    () =>
      tickets
        .filter(
          (ticket) =>
            ticket.name.toLowerCase().includes(query.toLowerCase()) ||
            ticket.store?.toLowerCase().includes(query.toLowerCase()),
        )
        .filter(
          (ticket) => category === "all" || ticket.categoryId === category,
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [tickets, query, category],
  );
  const saveTicket = async (ticket) => {
    await saveEncryptedObject(
      "objetos",
      { ...ticket, recordType: "ticket" },
      encryptionKey,
    );
    await load();
  };
  const saveCategory = async (customCategory) => {
    await saveEncryptedObject("objetos", customCategory, encryptionKey);
    await load();
  };
  const remove = async (ticket) => {
    await deleteEncryptedObject("objetos", ticket.id, encryptionKey);
    setSelected(null);
    await load();
  };
  const total = tickets
    .filter((ticket) => ticket.currency === "EUR")
    .reduce((sum, ticket) => sum + Number(ticket.amount), 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-5 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Tus compras, organizadas y seguras.
          </p>
          <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight">
            Mis tickets
          </h2>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="gap-2">
          <Plus className="size-4" />
          Añadir ticket
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="gap-2 p-4">
          <p className="text-sm text-muted-foreground">Tickets guardados</p>
          <p className="font-heading text-2xl font-semibold">
            {tickets.length}
          </p>
        </Card>
        <Card className="gap-2 p-4">
          <p className="text-sm text-muted-foreground">
            Total registrado · EUR
          </p>
          <p className="font-heading text-2xl font-semibold">
            {formatMoney(total)}
          </p>
        </Card>
        <Card className="gap-2 p-4">
          <p className="text-sm text-muted-foreground">Categorías propias</p>
          <p className="font-heading text-2xl font-semibold">
            {categories.length}
          </p>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por concepto o tienda…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las categorías</SelectItem>
            {[...defaultCategories, ...categories].map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {loading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Cargando tickets cifrados…
        </p>
      ) : visible.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((ticket) => {
            const selectedCategory = [...defaultCategories, ...categories].find(
              (item) => item.id === ticket.categoryId,
            );
            return (
              <button
                key={ticket.id}
                type="button"
                className="text-left"
                onClick={() => setSelected(ticket)}
              >
                <Card className="gap-3 p-3 transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <img
                    src={ticket.photo}
                    alt={`Ticket: ${ticket.name}`}
                    className="h-44 w-full rounded-xl bg-muted object-cover"
                  />
                  <div className="flex items-start justify-between gap-3 px-1">
                    <div className="min-w-0">
                      <h3 className="truncate font-heading font-semibold">
                        {ticket.name}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(ticket.date)}
                        {ticket.store ? ` · ${ticket.store}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatMoney(ticket.amount, ticket.currency)}
                    </span>
                  </div>
                  <span
                    className="mx-1 flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs"
                    style={{
                      backgroundColor: `${selectedCategory?.color ?? "#64748b"}18`,
                      color: selectedCategory?.color ?? "#64748b",
                    }}
                  >
                    {selectedCategory?.image && (
                      <img
                        src={selectedCategory.image}
                        alt=""
                        className="size-4 rounded-full object-cover"
                      />
                    )}
                    {selectedCategory?.name ?? "Sin categoría"}
                  </span>
                </Card>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed p-12 text-center">
          <ReceiptText className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-3 font-heading font-semibold">
            Aún no hay tickets
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Fotografía un recibo para tenerlo siempre a mano.
          </p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => setDialogOpen(true)}
          >
            Añadir primer ticket
          </Button>
        </div>
      )}
      <TicketFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSave={saveTicket}
        categories={categories}
        onAddCategory={saveCategory}
        paymentMethods={paymentMethods}
      />
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selected?.name}</DialogTitle>
            <DialogDescription>
              {selected
                ? `${formatDate(selected.date)} · ${formatMoney(selected.amount, selected.currency)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="grid max-h-[68vh] gap-4 overflow-y-auto sm:grid-cols-[1.2fr_0.8fr]">
              <img
                src={selected.photo}
                alt={`Ticket ampliado: ${selected.name}`}
                className="max-h-[65vh] w-full rounded-xl bg-muted object-contain"
              />
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Tienda</p>
                  <p className="font-medium">
                    {selected.store || "No indicada"}
                  </p>
                  {selected.address && (
                    <p className="text-sm text-muted-foreground">
                      {selected.address}
                    </p>
                  )}
                </div>
                {selected.paymentMethodId && (
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Método de pago
                    </p>
                    <p className="font-medium">
                      {paymentMethods.find(
                        (method) => method.id === selected.paymentMethodId,
                      )?.name || "Método eliminado"}
                      {paymentMethods.find(
                        (method) => method.id === selected.paymentMethodId,
                      )?.last4
                        ? ` ···· ${paymentMethods.find((method) => method.id === selected.paymentMethodId).last4}`
                        : ""}
                    </p>
                  </div>
                )}
                {selected.location && (
                  <StoreMapPicker
                    location={selected.location}
                    interactive={false}
                  />
                )}
                <div>
                  <p className="text-xs text-muted-foreground">Notas</p>
                  <p className="text-sm">{selected.notes || "Sin notas"}</p>
                </div>
                <Button
                  variant="destructive"
                  className="mt-auto"
                  onClick={() => remove(selected)}
                >
                  Eliminar ticket
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
