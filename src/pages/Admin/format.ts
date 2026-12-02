// Mise en forme des données d'administration.

const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

export function formatDate(seconds: number | null | undefined): string {
  return seconds ? dateFmt.format(new Date(seconds * 1000)) : "jamais";
}

/** Libellés lisibles des événements du journal de sécurité. */
export const eventLabel: Record<string, string> = {
  inscription: "Inscription",
  connexion: "Connexion",
  echec_connexion: "Échec de connexion",
  blocage_compte: "Blocage (nom)",
  blocage_ip: "Blocage (adresse)",
  limite_inscriptions: "Trop d'inscriptions",
  connexion_en_attente: "Connexion d'un compte en attente",
  connexion_suspendu: "Connexion d'un compte suspendu",
  admin_connexion: "Connexion admin",
  admin_echec: "Échec connexion admin",
  admin_blocage: "Blocage admin",
  admin_action: "Action admin",
  admin_designe: "Administrateur désigné",
  admin_2fa_renouvelee: "Double authentification renouvelée",
  refus: "Accès refusé",
  sauvegarde_echec: "Échec de sauvegarde",
};

/** Niveau d'alerte d'un événement (pour la couleur). */
export function eventLevel(kind: string): "info" | "warn" | "alert" {
  if (/echec|blocage|limite|refus|sauvegarde_echec/.test(kind)) return kind.startsWith("admin") || kind.startsWith("blocage") ? "alert" : "warn";
  return "info";
}
