# Nova

Application Windows pour envoyer des GIF, des images et de courtes vidéos qui apparaissent
**directement sur l'écran de tes amis**, dans une fenêtre flottante, à l'endroit et pour la
durée que tu choisis.

Construite avec [Tauri 2](https://tauri.app), React, TypeScript et Rust.

## Fonctionnalités

- **Envoi à l'écran** : GIF, PNG, JPEG, WebP, vidéos MP4/WebM (15 s maximum), avec texte par-dessus,
  son MP3, position (coins, centre ou emplacement libre) et durée.
- **Fenêtres flottantes natives** : sans bordure, transparentes, toujours au premier plan, sans
  voler le clavier, sur l'écran de ton choix.
- **Amis et groupes** : ajout par identifiant unique (#A7K92X), groupes avec rôles.
- **Messagerie** : historique gardé uniquement sur ton PC.
- **Chiffrement de bout en bout** des messages et des médias (WebCrypto : ECDH P-256, HKDF,
  AES-256-GCM), avec un code de sécurité à comparer.
- **Confidentialité** : qui peut t'afficher des contenus, qui peut t'ajouter, statut masqué,
  blocages.
- **Compte sans adresse e-mail** : code de secours pour retrouver l'accès.
- Thèmes clair et sombre, notifications Windows, démarrage avec Windows, icône près de l'horloge.

## Ce dépôt : le code de l'application, et rien d'autre

- **Aucun serveur n'est inclus ni configuré.** Nova est un client : il a besoin d'un serveur
  Nova pour les comptes, les amis et le relais des envois. Son adresse se saisit en bas de
  l'écran de connexion, ou se fixe à la construction (voir plus bas).
- **Aucune mise à jour automatique** : cette version ne contacte aucun serveur de mise à jour.
  Tu peux en ajouter à ta propre version (voir plus bas).
- **Aucun installeur n'est fourni** : construis l'application depuis le code.

## Construire depuis le code

### Prérequis (Windows 10 ou 11)

- [Node.js](https://nodejs.org) 20 ou plus récent
- [Rust](https://rustup.rs) (stable)
- Les [prérequis Tauri pour Windows](https://tauri.app/start/prerequisites/) : outils de
  compilation C++ de Visual Studio et WebView2 (déjà présent sur Windows 11)

### Lancer en développement

```powershell
npm install
npm run tauri dev
```

### Choisir le serveur par défaut (facultatif)

Crée un fichier `.env.local` à la racine (il est ignoré par git) :

```
VITE_NOVA_SERVER=https://ton-serveur-nova.example.com
# Facultatif : panneau d'administration sur ton réseau local
VITE_NOVA_ADMIN_URL=http://192.168.1.10:8791
```

Sans ce fichier, l'adresse du serveur est demandée à l'écran de connexion.

### Construire l'installeur

```powershell
npm run tauri build
```

L'installeur est créé dans `src-tauri/target/release/bundle/nsis/`. Il n'est pas signé :
Windows peut afficher « Windows a protégé votre ordinateur » la première fois ; clique sur
**Informations complémentaires**, puis **Exécuter quand même**.

### Ajouter des mises à jour automatiques (facultatif)

1. Crée ta paire de clés (garde la clé privée pour toi, ne la publie jamais) :

   ```powershell
   npm run tauri signer generate -- -w $HOME\.tauri\ma-cle.key
   ```

2. Crée un fichier de configuration à toi, par exemple `src-tauri/tauri.ma-version.conf.json`,
   fusionné à la construction :

   ```json
   {
     "bundle": { "createUpdaterArtifacts": true },
     "plugins": {
       "updater": {
         "pubkey": "CONTENU DE ma-cle.key.pub",
         "endpoints": ["https://ton-serveur.example.com/latest.json"],
         "windows": { "installMode": "passive" }
       }
     }
   }
   ```

3. Ajoute `VITE_NOVA_UPDATES=1` dans `.env.local`, puis construis :

   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content $HOME\.tauri\ma-cle.key -Raw
   $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
   npm run tauri build -- --config src-tauri/tauri.ma-version.conf.json
   ```

4. Publie l'installeur et un `latest.json` (format décrit dans la
   [documentation du plugin updater](https://v2.tauri.app/plugin/updater/)) à l'adresse de
   `endpoints`. L'application propose alors la mise à jour dans Paramètres > Général.

## Organisation du code

```
src/               interface (React + TypeScript)
  app/             état global : session, messagerie, réglages
  net/             appels au serveur, chiffrement de bout en bout, envois
  native/          fenêtres flottantes, notifications, démarrage avec Windows, mises à jour
  pages/           Accueil, Bibliothèque, Amis, Messages, Paramètres, Administration
  popup/           contenu des fenêtres flottantes
src-tauri/         partie Rust : fenêtres flottantes, icône près de l'horloge, instance unique
```

## Licence

[MIT](LICENSE)
