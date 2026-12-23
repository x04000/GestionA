import { useEffect } from "react";
import { loadGoogleIdentity } from "../libs/drive";
import CloudCard from "./cloud-card";

export default function DriveCard({ drive }) {
  // Google opens a popup, so its script has to be ready before the click.
  useEffect(() => {
    loadGoogleIdentity().catch(() => {});
  }, []);

  return <CloudCard title="Google Drive" service="drive" sync={drive} />;
}
