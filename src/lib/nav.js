import {
  BarChart3, Building2, CalendarDays, Columns3, Download, FileText, Inbox, PenLine, Presentation, Settings, Sunrise, Trophy, Users, Zap,
} from "lucide-react";

export const NAV_GROUPS = [
  { label: "Work", items: [
    { to: "/", label: "Today", icon: Sunrise, badge: "today" },
    { to: "/replies", label: "Replies", icon: Inbox, badge: "owe" },
    { to: "/compose", label: "Compose", icon: PenLine },
    { to: "/automation", label: "Automation", icon: Zap },
  ] },
  { label: "People", items: [
    { to: "/contacts", label: "Contacts", icon: Users },
    { to: "/firms", label: "Firms", icon: Building2 },
    { to: "/pipeline", label: "Pipeline", icon: Columns3 },
  ] },
  { label: "Insight", items: [
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { to: "/pitches", label: "Stock pitches", icon: Presentation },
    { to: "/templates", label: "Templates", icon: FileText },
    { to: "/calendar", label: "Calendar", icon: CalendarDays },
  ] },
  { label: "Setup", items: [
    { to: "/import", label: "Import", icon: Download },
    { to: "/settings", label: "Settings", icon: Settings },
  ] },
];
