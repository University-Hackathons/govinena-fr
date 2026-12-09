import { NotificationPreferences } from "@/features/notifications/components/notification-preferences";

export function SettingsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Choose which alerts you receive. Use the header menu to change your color theme.</p>
      </header>
      <NotificationPreferences />
    </article>
  );
}
