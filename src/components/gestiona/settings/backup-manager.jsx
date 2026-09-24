import { useRef, useState } from "react";
import { Download, FileJson, ShieldAlert, Upload } from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { createEncryptedBackup, importEncryptedBackup } from "../libs/idb";

export default function BackupManager({ encryptionKey, onKeyChanged }) {
  const fileInput = useRef(null);
  const [fileText, setFileText] = useState("");
  const [fileName, setFileName] = useState("");
  const [backupPin, setBackupPin] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const exportBackup = async () => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const contents = await createEncryptedBackup(encryptionKey);
      const url = URL.createObjectURL(
        new Blob([contents], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `gestiona-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setSuccess("Backup cifrado descargado.");
    } catch (cause) {
      setError(cause.message || "No se pudo exportar.");
    } finally {
      setBusy(false);
    }
  };

  const chooseFile = async (file) => {
    setError("");
    setSuccess("");
    setFileText("");
    setFileName("");
    setConfirmReplace(false);
    if (!file) return;
    if (file.size > 100_000_000) {
      setError("El archivo de backup supera el límite de 100 MB.");
      return;
    }
    try {
      setFileText(await file.text());
      setFileName(file.name);
      setConfirmReplace(true);
    } catch {
      setError("No se pudo leer el archivo.");
    }
  };

  const restore = async () => {
    setBusy(true);
    setError("");
    try {
      const newKey = await importEncryptedBackup(fileText, backupPin);
      onKeyChanged(newKey);
      setConfirmReplace(false);
      setFileText("");
      setFileName("");
      setBackupPin("");
      setSuccess(
        "Backup restaurado. El PIN incluido en el backup ahora es el PIN de esta bóveda.",
      );
    } catch (cause) {
      setError(cause.message || "No se pudo restaurar el backup.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="grid w-full gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FileJson className="size-5" />
        </span>
        <div>
          <h3 className="font-heading font-semibold">Backup cifrado</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Exporta e importa tus suscripciones, tickets, categorías e historial
            dentro de un JSON cifrado con tu clave maestra.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={exportBackup}
          disabled={busy}
          className="gap-2"
        >
          <Download className="size-4" />
          Exportar JSON
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          className="gap-2"
        >
          <Upload className="size-4" />
          Importar JSON
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(event) => chooseFile(event.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-sm text-emerald-600">
          {success}
        </p>
      )}
      <Dialog
        open={confirmReplace}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setConfirmReplace(false);
            setBackupPin("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-destructive" />
              Reemplazar todos los datos
            </DialogTitle>
            <DialogDescription>
              Vas a importar «{fileName}». Esta operación borrará y reemplazará
              todas las suscripciones, tickets, categorías, historial y el PIN
              actual con los datos y PIN de este backup.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="backup-pin">
              PIN que se usó al crear este backup
            </Label>
            <Input
              id="backup-pin"
              inputMode="numeric"
              type="password"
              maxLength={6}
              value={backupPin}
              onChange={(event) =>
                setBackupPin(event.target.value.replace(/\D/g, ""))
              }
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={() => setConfirmReplace(false)}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              type="button"
              onClick={restore}
              disabled={busy || backupPin.length !== 6}
            >
              {busy ? "Descifrando e importando…" : "Sí, reemplazar todo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
