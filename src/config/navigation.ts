import {
  Activity,
  ChartNoAxesCombined,
  History,
  LayoutDashboard,
  Settings,
  Sprout,
  Store,
  UserRound,
} from "lucide-react";

export const navigation = [
  { href: "/dashboard", label: "Dashboard", key: "dashboard", icon: LayoutDashboard },
  { href: "/produce", label: "Produce", key: "produce", icon: Sprout },
  { href: "/markets", label: "Markets", key: "markets", icon: Store },
  {
    href: "/recommendations",
    label: "Recommendations",
    key: "recommendations",
    icon: ChartNoAxesCombined,
  },
  { href: "/monitoring", label: "Monitoring", key: "monitoring", icon: Activity },
  { href: "/history", label: "History", key: "history", icon: History },
  { href: "/profile", label: "Profile", key: "profile", icon: UserRound },
  { href: "/settings", label: "Settings", key: "settings", icon: Settings },
] as const;
