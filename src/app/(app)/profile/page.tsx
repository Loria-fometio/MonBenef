"use client";


import { t } from "@/i18n";
import { LangSwitch } from "@/components/LangSwitch";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Mail, Phone, Settings, User } from "lucide-react";
import { useAuth, useToast } from "@/components/Providers";
import { errorMessage, isDemoMode, store } from "@/lib/store";
import { formatPhone } from "@/lib/utils";

export default function ProfilePage() {
  const { profile, refresh } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState(profile?.name ?? "");
  const [saving, setSaving] = useState(false);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast(t("Entre ton nom"), "error");
    setSaving(true);
    try {
      await store.updateName(name);
      await refresh();
      toast(t("Nom mis à jour"));
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await store.signOut();
    await refresh();
    router.replace("/login");
  }

  if (!profile) return null;
  const initials = profile.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("Profil")}</h1>

      <div className="card flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-light text-xl font-bold text-primary-dark">{initials}</div>
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold">{profile.name}</p>
          {profile.phone && (
            <p className="flex items-center gap-1 text-sm text-ink-muted"><Phone size={16} /> {formatPhone(profile.phone)}</p>
          )}
          {profile.email && (
            <p className="flex items-center gap-1 truncate text-sm text-ink-muted"><Mail size={16} /> {profile.email}</p>
          )}
        </div>
      </div>

      <form onSubmit={saveName} className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><Settings size={20} /> {t("Paramètres")}</h2>
        <div>
          <label htmlFor="name" className="label">{t("Ton nom")}</label>
          <div className="relative">
            <User size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input id="name" className="input pl-10" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <button className="btn-primary w-full" disabled={saving || name.trim() === profile.name}>{t("Enregistrer")}</button>
      </form>

      <div className="card flex items-center justify-between gap-3 p-5">
        <p className="text-base font-semibold">{t("Langue de l'appli")}</p>
        <LangSwitch />
      </div>

      <button onClick={logout} className="btn w-full border border-danger/30 bg-white text-danger hover:bg-red-50">
        <LogOut size={20} /> {t("Me déconnecter")}
      </button>

      <p className="text-center text-sm text-ink-faint">MonBenef v0.2{isDemoMode && t(" · mode démo")}</p>
    </div>
  );
}
