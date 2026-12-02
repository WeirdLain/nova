// Notes de version affichées dans l'application (fenêtre « Nouveautés » et Paramètres).
// À compléter à chaque nouvelle version, la plus récente en premier.

export interface Release {
  version: string;
  /** Date de publication (AAAA-MM-JJ) */
  date: string;
  /** Résumé en une phrase */
  title: string;
  changes: string[];
  /** Corrections */
  fixes?: string[];
}

export const changelog: Release[] = [
  {
    version: "1.0.1",
    date: "2026-12-02",
    title: "Nova est open source",
    changes: [
      "Le code de l'application est public sur GitHub : github.com/WeirdLain/nova.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-11-27",
    title: "Nova 1.0",
    changes: [
      "Première version complète de Nova : envoie des GIF, images et vidéos qui apparaissent directement sur l'écran de tes amis.",
      "Messages chiffrés de bout en bout, amis, groupes, confidentialité, code de secours et mises à jour en un clic.",
      "Merci à ceux qui ont testé les versions précédentes.",
    ],
  },
  {
    version: "0.4.5",
    date: "2026-11-27",
    title: "Contenus affichés tels quels",
    changes: [
      "Les GIF, images et vidéos reçus s'affichent comme à l'origine : angles droits, et la transparence d'un GIF ou PNG est conservée.",
    ],
  },
  {
    version: "0.4.4",
    date: "2026-11-27",
    title: "Compte, confidentialité et audio",
    changes: [
      "Code de secours : « Mot de passe oublié ? » à la connexion permet de choisir un nouveau mot de passe, sans adresse e-mail. Crée le tien dans Paramètres > Compte.",
      "Paramètres > Compte : changer son mot de passe, déconnecter tous ses appareils, supprimer son compte.",
      "Paramètres > Confidentialité fonctionne : qui peut afficher des contenus sur ton écran, qui peut t'ajouter, statut masqué, personnes bloquées.",
      "Bloquer quelqu'un depuis sa carte d'ami ou sa demande d'ami.",
      "Paramètres > Audio fonctionne : volume des contenus reçus, son toujours coupé, son d'arrivée, choix de la sortie audio.",
    ],
  },
  {
    version: "0.4.3",
    date: "2026-11-27",
    title: "Thème clair et inscription immédiate",
    changes: [
      "Paramètres > Apparence fonctionne : thème Système, Sombre, Minuit ou Clair, couleur d'accent, taille de l'interface et mode compact, enregistrés sur ce PC.",
      "Créer un compte ne demande plus d'attendre une validation : le compte est utilisable tout de suite, toujours sans adresse e-mail.",
      "Protection contre la création de comptes en masse : 3 comptes par jour et par connexion au maximum.",
    ],
  },
  {
    version: "0.4.2",
    date: "2026-11-27",
    title: "Vérifier les mises à jour",
    changes: [
      "Paramètres > Général : bouton « Vérifier les mises à jour », qui propose d'installer tout de suite.",
      "Nova vérifie aussi tout seul toutes les heures, sans avoir à le relancer.",
      "Ménage : retrait du test « Communication avec Rust » et du choix de langue qui n'avait aucun effet.",
    ],
  },
  {
    version: "0.4.1",
    date: "2026-11-26",
    title: "Vidéos jusqu'à 15 secondes",
    changes: [
      "Une vidéo s'affiche le temps de sa lecture, 15 secondes maximum.",
      "Durée d'affichage des GIF et images : à partir d'une seconde.",
      "L'onglet Reçus de la bibliothèque est retiré : un contenu reçu n'est plus gardé après son affichage.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-11-26",
    title: "Chiffrement de bout en bout, statut, historique",
    changes: [
      "Messages, GIF, images et vidéos chiffrés de bout en bout : le serveur et les intermédiaires réseau ne peuvent plus les lire.",
      "« Vérifier » dans une conversation : un code de sécurité à comparer avec ton ami.",
      "Statut réel visible par tes amis : en ligne, absent, ne pas déranger, invisible.",
      "Ne pas déranger : aucune notification ni fenêtre flottante, les contenus vont dans Reçus.",
      "Bibliothèque > Reçus : revoir un contenu reçu, le garder dans ta bibliothèque, le supprimer.",
      "Notifications Windows quand Nova est caché (messages, demandes d'ami, contenus).",
      "Position « Libre » à l'envoi : fais glisser la case où tu veux, l'endroit est retenu.",
      "Paramètres > Notifications réellement appliqués : taille, imposer ma position, affichage.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-11-26",
    title: "Messagerie",
    changes: [
      "Vraie messagerie avec tes amis et dans tes groupes (les exemples de démonstration ont été retirés).",
      "Tes messages restent sur ton PC : le serveur les transmet sans les garder.",
      "Ami hors ligne : il reçoit tes messages à sa reconnexion (7 jours maximum).",
      "État de tes messages : envoi, envoyé, distribué ; « Réessayer » en cas d'échec.",
      "Messages non lus sur le menu, notification à l'arrivée d'un message.",
      "Bouton « Écrire » sur chaque ami et chaque groupe.",
      "Effacer une conversation de ce PC.",
    ],
  },
  {
    version: "0.2.2",
    date: "2026-11-26",
    title: "Notes de version",
    changes: [
      "Cette fenêtre : après chaque mise à jour, Nova affiche ce qui a changé.",
      "Historique de toutes les versions dans Paramètres > Général > Notes de version.",
    ],
  },
  {
    version: "0.2.1",
    date: "2026-11-26",
    title: "Nova reste actif en arrière-plan",
    changes: [
      "Lancement automatique avec Windows (désactivable dans Paramètres > Général).",
      "La croix cache Nova près de l'horloge : tu continues à recevoir les contenus de tes amis.",
      "Clic droit sur l'icône près de l'horloge, puis « Quitter Nova » pour l'arrêter vraiment.",
      "Une seule copie de Nova à la fois : la relancer ré-affiche simplement la fenêtre.",
    ],
    fixes: ["Fenêtre réduite ou cachée : Nova ne se reconnecte plus inutilement toutes les minutes."],
  },
  {
    version: "0.2.0",
    date: "2026-11-26",
    title: "Suivi des envois et amis hors ligne",
    changes: [
      "Envois récents sur l'accueil : envoyé, reçu puis affiché, pour chaque ami.",
      "Option « Garder pour les amis hors ligne » : le contenu est livré à leur reconnexion (24 h maximum).",
      "Connexion vérifiée en continu et reconnexion automatique après une coupure.",
      "Mises à jour automatiques et signées.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-11-26",
    title: "Première version",
    changes: [
      "Comptes validés par l'administrateur, amis et groupes.",
      "Envoi de GIF, images et vidéos courtes qui s'affichent directement sur l'écran de tes amis.",
      "Position, durée, texte et son choisis par l'expéditeur.",
    ],
  },
];
