"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/Providers";
import { BottomNav } from "@/components/BottomNav";
import { Splash } from "@/components/Splash";
import { DemoBanner } from "@/components/DemoBanner";
import { SyncBanner } from "@/components/SyncBanner";

/** Espace connecté : redirige vers /login sans session, ajoute la barre de navigation. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !profile) router.replace("/login");
  }, [loading, profile, router]);

  if (loading || !profile) return <Splash />;

  return (
    <div className="min-h-screen">
      <DemoBanner />
      <SyncBanner />
      <main className="mx-auto max-w-app px-4 pb-28 pt-6">{children}</main>
      <BottomNav />
    </div>
  );
}
