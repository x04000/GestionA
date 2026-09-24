import { Music2, Video, Cloud, Gamepad2, ShoppingBag, Sparkles } from "lucide-react"

export const subscriptionCatalog = [
  { id: "netflix", name: "Netflix", category: "Entretenimiento", color: "#e50914", domain: "netflix.com", logo: "/brands/netflix.svg", icon: Video },
  { id: "spotify", name: "Spotify", category: "Música", color: "#1db954", domain: "spotify.com", logo: "/brands/spotify.svg", icon: Music2 },
  { id: "youtube-premium", name: "YouTube Premium", category: "Entretenimiento", color: "#ff0033", domain: "youtube.com", logo: "/brands/youtube.svg", icon: Video },
  { id: "disney-plus", name: "Disney+", category: "Entretenimiento", color: "#113ccf", domain: "disneyplus.com", logo: "/brands/disney-plus.svg", icon: Sparkles },
  { id: "icloud", name: "iCloud+", category: "Nube", color: "#3693f3", domain: "apple.com", logo: "/brands/icloud.svg", icon: Cloud },
  { id: "playstation-plus", name: "PlayStation Plus", category: "Videojuegos", color: "#003791", domain: "playstation.com", logo: "/brands/playstation.svg", icon: Gamepad2 },
  { id: "amazon-prime", name: "Amazon Prime", category: "Compras", color: "#00a8e0", domain: "primevideo.com", logo: "/brands/prime-video.svg", icon: ShoppingBag },
  { id: "custom", name: "Personalizada", category: "Otra", color: "#6366f1", icon: Sparkles },
]

export const cycleLabels = { weekly: "Semanal", monthly: "Mensual", quarterly: "Cada 3 meses", semiannual: "Cada 6 meses", yearly: "Anual", custom: "Personalizado" }
