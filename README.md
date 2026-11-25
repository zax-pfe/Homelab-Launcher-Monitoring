# Homelab XP

Un bureau Windows XP (thème Luna) dans le navigateur, qui sert de lanceur pour les services du homelab (Immich, Jellyfin, Grafana, Prometheus…). Chaque service s'ouvre soit dans une fenêtre XP sur le bureau, soit dans un nouvel onglet.

## Développement

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npx tsc --noEmit
npm run build
```

## Ajouter ou modifier un service

Tout se passe dans [`src/config/apps.json`](src/config/apps.json) :

```json
{
  "id": "immich",
  "name": "Immich",
  "description": "Photo and video backup",
  "url": "http://immich.homelab.local",
  "icon": "/icons/immich.svg",
  "category": "Media",
  "desktop": true,
  "startMenu": true,
  "enabled": true,
  "openMode": "window"
}
```

- `desktop` / `startMenu` : où l'application apparaît.
- `enabled: false` : l'application est masquée partout.
- `category` : regroupement dans « All Programs ».
- `openMode` : `"window"` (fenêtre sur le bureau, dans une iframe) ou `"tab"` (nouvel onglet, valeur par défaut).
- Une entrée invalide (champ manquant, `id` en double) est ignorée avec un avertissement dans la console.

## Visuels (pack d'assets XP)

Le pack (réduit à ce qui sert) est dans `public/Assets` : fonds d'écran, polices, et les planches sources des icônes / éléments d'interface.

- **Fonds d'écran** et **polices** (Tahoma, Franklin Gothic du bouton *start*) sont utilisés directement depuis `public/Assets/Wallpapers` et `public/Assets/Fonts`. Pour ajouter ou retirer un fond d'écran : dépose / supprime l'image (PNG, JPG ou WebP) dans `public/Assets/Wallpapers`, puis lance `npm run assets` — la liste de [`src/config/personalization.json`](src/config/personalization.json) est régénérée (Bliss reste le fond par défaut). Un fond supprimé qui était sélectionné revient automatiquement à Bliss.
- **Icônes** et **éléments d'interface** (bouton *start*, boutons de fenêtre, drapeau) sont découpés depuis les planches par un script, vers `public/icons/` et `public/ui/` :

  ```bash
  npm run assets
  ```

  Pour utiliser une autre icône du pack : repère sa colonne / ligne sur `public/Assets/Icons/WinIcons_<taille>.png` (cases de 16, 32 ou 48 px, comptées à partir de 0), ajoute une ligne dans [`scripts/extract-xp-assets.mjs`](scripts/extract-xp-assets.mjs), relance `npm run assets`, puis référence le fichier (ex. dans le champ `icon` de `apps.json`).
- Tu peux aussi mettre n'importe quel PNG / SVG dans `public/icons/services/` et l'indiquer dans `apps.json`.
- **Avatars** : les images de `public/avatars/` (PNG, JPG, GIF ou WebP, idéalement 48×48). Ajoute / supprime un fichier puis lance `npm run assets` pour régénérer la liste ; le nom du fichier donne le nom affiché (`palm-trees.png` → « Palm trees »). Le canard (`duck.png`) est l'avatar par défaut. Attention aux fichiers BMP renommés en `.jpg` : convertis-les d'abord (`sips -s format png fichier.jpg --out fichier.png` sur macOS).

Seuls `Wallpapers/` et `Fonts/` du pack partent dans l'image Docker (voir `.dockerignore`) ; `Icons/`, `Frame/` et `Logo/` ne servent qu'à l'extraction (`npm run assets`) — ne les supprime pas si tu veux pouvoir ajouter des icônes.

## Fenêtres internes (`openMode: "window"`)

Les fenêtres se déplacent par la barre de titre, se redimensionnent par le coin bas-droit, se réduisent / agrandissent / ferment comme sous XP, et apparaissent dans la barre des tâches. Le bouton *Open in new tab* reste disponible dans chaque fenêtre.

Un service ne s'affiche dans une fenêtre **que s'il l'autorise**. Si la fenêtre reste blanche ou affiche une erreur :

- le service envoie probablement `X-Frame-Options` ou `Content-Security-Policy: frame-ancestors`. Vérifie avec :
  ```bash
  curl -sI http://immich.homelab.local | grep -iE "x-frame-options|frame-ancestors"
  ```
  Si la commande affiche une de ces lignes, repasse le service en `"tab"` (ou autorise l'intégration côté service).
- **Grafana** refuse par défaut : active `allow_embedding = true` dans la section `[security]` de sa configuration (c'est pourquoi il est en `"tab"` ici).
- un bureau servi en **HTTPS** ne peut pas afficher un service en **HTTP**.
- pour rester connecté dans la fenêtre, le bureau et les services doivent partager le même domaine (ex. `xp.homelab.lan` et `immich.homelab.lan`), sinon le navigateur bloque les cookies de session.

## Préférences

Nom de session, avatar, fond d'écran, taille des icônes, position des icônes, favoris du menu Démarrer et options de la barre des tâches sont enregistrés dans le `localStorage` du navigateur (donc **par navigateur / appareil**). Ils se règlent via le menu Démarrer → *User Accounts*, *Display*, *Taskbar and Start Menu*. Le bouton *Restore Defaults* remet tout à zéro.

Clic droit sur une application du menu Démarrer → *Pin / Unpin from Start menu* pour gérer les favoris (affichés aussi dans la barre des tâches).

## Déploiement (Docker)

Sur le serveur Ubuntu, dans le dossier du projet :

```bash
docker compose up -d --build
```

Le bureau est alors accessible sur `http://<ip-du-serveur>:3000` depuis le réseau local. Pour changer de port, modifie `ports` dans [`docker-compose.yml`](docker-compose.yml) (ex. `"8080:3000"`).

`apps.json` et les visuels sont intégrés à l'image au moment du build : après une modification, relance `docker compose up -d --build`.

### PWA

Un manifest (`/manifest.webmanifest`) et une icône sont fournis. L'installation comme application (« Installer Homelab XP » dans Chrome/Edge) nécessite que le site soit servi en **HTTPS** (ou sur `localhost`) — à prévoir derrière un reverse proxy (Caddy, Traefik, Nginx Proxy Manager…).
