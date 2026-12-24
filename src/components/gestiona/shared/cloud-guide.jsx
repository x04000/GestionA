import { useState } from "react";
import { Check, Copy, ExternalLink, Eye, EyeOff } from "lucide-react";
import { useI18n } from "../../../i18n/use-i18n";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { redirectUri } from "../libs/dropbox";
import { hasBuiltInKey, isValidKey } from "../libs/cloud-keys";

const GOOGLE_CONSOLE = "https://console.cloud.google.com";
const guides = {
  dropbox: {
    title: "Dropbox",
    // Dropbox wants the final slash and Google rejects it.
    address: redirectUri,
    placeholder: "a1b2c3d4e5f6g7h",
    steps: [
      { id: "s1", link: "https://www.dropbox.com/developers/apps/create" },
      { id: "s2" },
      {
        id: "s3",
        items: [
          "account_info.read",
          "files.metadata.read",
          "files.content.read",
          "files.content.write",
        ],
      },
      { id: "s4", address: true },
      { id: "s5" },
    ],
  },
  drive: {
    title: "Google Drive",
    address: () => window.location.origin,
    placeholder: "….apps.googleusercontent.com",
    steps: [
      { id: "s1", link: `${GOOGLE_CONSOLE}/projectcreate` },
      {
        id: "s2",
        link: `${GOOGLE_CONSOLE}/apis/library/drive.googleapis.com`,
      },
      { id: "s3", link: `${GOOGLE_CONSOLE}/auth/audience` },
      { id: "s4", link: `${GOOGLE_CONSOLE}/auth/clients`, address: true },
      { id: "s5" },
    ],
  },
};

function CopyButton({ value, ...props }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState("");
  const done = Boolean(value) && copied === value;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch (cause) {
      // The text can still be selected by hand.
      console.warn("No se pudo copiar", cause);
    }
  };
  return (
    <Button type="button" variant="outline" onClick={copy} {...props}>
      {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{t(done ? "guide.copied" : "guide.copy")}</span>
    </Button>
  );
}

function CopyAddress({ value }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted p-2 pl-3">
      <code className="min-w-0 flex-1 basis-40 break-all select-all">
        {value}
      </code>
      <CopyButton value={value} size="sm" />
    </div>
  );
}

/** Explains how to get an own key for a service, and takes it. */
export default function CloudGuide({
  service,
  ownKey,
  onSave,
  onRemove,
  onClose,
}) {
  const { t } = useI18n();
  const guide = guides[service];
  const [value, setValue] = useState(ownKey);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");

  const run = async (action) => {
    setError("");
    try {
      await action();
      onClose();
    } catch (cause) {
      console.error(cause);
      setError(t("common.actionError"));
    }
  };
  const submit = (event) => {
    event.preventDefault();
    const key = value.trim();
    if (isValidKey(service, key)) run(() => onSave(key));
    else setError(t(`guide.${service}.badKey`));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8">
            {t("guide.title", { service: guide.title })}
          </DialogTitle>
          <DialogDescription>
            {t(hasBuiltInKey(service) ? "guide.optional" : "guide.needed", {
              service: guide.title,
            })}
          </DialogDescription>
        </DialogHeader>
        <ol className="grid list-decimal gap-4 pl-5 text-sm marker:font-semibold marker:text-primary">
          {guide.steps.map(({ id, link, items, address }) => (
            <li key={id} className="pl-1">
              <div className="grid gap-2">
                <p>{t(`guide.${service}.${id}`)}</p>
                {items && (
                  <ul className="grid gap-1 rounded-xl bg-muted p-3">
                    {items.map((item) => (
                      <li key={item}>
                        <code>{item}</code>
                      </li>
                    ))}
                  </ul>
                )}
                {address && <CopyAddress value={guide.address()} />}
                {link && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="w-fit max-w-full"
                  >
                    <a href={link} target="_blank" rel="noreferrer">
                      <ExternalLink aria-hidden="true" />
                      {t("guide.openPage")}
                    </a>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <form onSubmit={submit} className="grid gap-3 border-t pt-4">
          <Label htmlFor="cloud-key">{t(`guide.${service}.key`)}</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="cloud-key"
              type={visible ? "text" : "password"}
              className="min-w-0 flex-1 basis-48"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={guide.placeholder}
              aria-invalid={Boolean(error)}
              aria-describedby="cloud-key-help"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <Button
              type="button"
              variant="outline"
              aria-controls="cloud-key"
              onClick={() => setVisible(!visible)}
            >
              {visible ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
              {t(visible ? "guide.hide" : "guide.show")}
            </Button>
            <CopyButton value={value.trim()} disabled={!value.trim()} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p id="cloud-key-help" className="text-sm text-muted-foreground">
            {t("guide.otherDevices")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(`guide.${service}.note`)}
          </p>
          <DialogFooter>
            {ownKey && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => run(onRemove)}
              >
                {t("guide.remove")}
              </Button>
            )}
            <Button type="submit" disabled={!value.trim()}>
              {t("guide.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
