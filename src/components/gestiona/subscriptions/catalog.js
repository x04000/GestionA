import { Music2, Video, Cloud, Gamepad2, ShoppingBag, Sparkles } from "lucide-react"

export const subscriptionCatalog = [
  { id: "netflix", name: "Netflix", category: "Entretenimiento", color: "#e50914", icon: Video },
  { id: "spotify", name: "Spotify", category: "Música", color: "#1db954", icon: Music2 },
  { id: "youtube-premium", name: "YouTube Premium", category: "Entretenimiento", color: "#ff0033", icon: Video },
  { id: "disney-plus", name: "Disney+", category: "Entretenimiento", color: "#113ccf", icon: Sparkles },
  { id: "icloud", name: "iCloud+", category: "Nube", color: "#3693f3", icon: Cloud },
  { id: "playstation-plus", name: "PlayStation Plus", category: "Videojuegos", color: "#003791", icon: Gamepad2 },
  { id: "amazon-prime", name: "Amazon Prime", category: "Compras", color: "#00a8e0", icon: ShoppingBag },
  { id: "custom", name: "Personalizada", category: "Otra", color: "#6366f1", icon: Sparkles },
]

export const cycleLabels = { monthly: "Mensual", yearly: "Anual", weekly: "Semanal" }
