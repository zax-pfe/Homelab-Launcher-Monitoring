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

## Gérer les services

Depuis le bureau : menu **start → Add or Remove Programs**.

- Ajouter (*Add New*), modifier, supprimer (*Remove*) et réordonner (*Move Up / Move Down*) les services. L'ordre est celui du bureau et du menu Démarrer.
- Pour chaque service : nom, description, adresse (`http://` ou `https://` uniquement), catégorie (regroupement dans « All Programs »), icône, *Enabled*, *Show on the desktop*, *Show in the Start menu*, et l'ouverture : **dans une fenêtre** sur le bureau ou **dans un nouvel onglet**.
- **Change Icon…** : choisis une icône de la galerie XP, ou *Browse…* pour envoyer ta propre image (PNG, JPG, GIF ou WebP, 512 Ko max, idéalement 48×48).
- Les modifications restent en brouillon jusqu'à **Apply** (enregistre) ou **OK** (enregistre et ferme). **Cancel** les abandonne.

Le catalogue est enregistré **sur le serveur**, donc partagé par tous les appareils, dans `DATA_DIR` (`./data` en développement, volume Docker `homelab-xp-data` en production) :

- `data/apps.json` : la liste des services ;
- `data/icons/` : les icônes envoyées.

Tant que rien n'a été enregistré depuis l'interface, c'est le catalogue par défaut [`src/config/apps.json`](src/config/apps.json) qui est utilisé. Pour revenir à ce catalogue par défaut, supprime `data/apps.json`.

> Il n'y a pas de mot de passe : toute personne ayant accès au bureau sur ton réseau local peut modifier les services.

## Visuels (pack d'assets XP)

Le pack (réduit à ce qui sert) est dans `public/Assets` : fonds d'écran, polices, et les planches sources des icônes / éléments d'interface.

- **Fonds d'écran** et **polices** (Tahoma, Franklin Gothic du bouton *start*) sont utilisés directement depuis `public/Assets/Wallpapers` et `public/Assets/Fonts`. Pour ajouter ou retirer un fond d'écran : dépose / supprime l'image (PNG, JPG ou WebP) dans `public/Assets/Wallpapers`, puis lance `npm run assets` — la liste de [`src/config/personalization.json`](src/config/personalization.json) est régénérée (Bliss reste le fond par défaut). Un fond supprimé qui était sélectionné revient automatiquement à Bliss.
- **Icônes** et **éléments d'interface** (bouton *start*, boutons de fenêtre, drapeau) sont découpés depuis les planches par un script, vers `public/icons/` et `public/ui/` :

  ```bash
  npm run assets
  ```

  Pour utiliser une autre icône du pack : repère sa colonne / ligne sur `public/Assets/Icons/WinIcons_<taille>.png` (cases de 16, 32 ou 48 px, comptées à partir de 0), ajoute une ligne dans la liste `GALLERY` de [`scripts/extract-xp-assets.mjs`](scripts/extract-xp-assets.mjs) et relance `npm run assets` : l'icône apparaît dans la galerie *Change Icon*.
- Pour une icône qui n'est pas dans le pack : *Change Icon… → Browse…* depuis l'interface.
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

Prérequis sur le serveur (Ubuntu) : Docker Engine avec le plugin Compose (`docker compose version`). L'image fonctionne en x86-64 comme en ARM64 (Raspberry Pi).

### Première installation

```bash
git clone <url-du-depot> homelab-xp
cd homelab-xp
docker compose up -d --build
```

Le bureau est accessible sur `http://<ip-du-serveur>:3000` depuis le réseau local. `docker ps` doit afficher le conteneur `homelab-xp` en `(healthy)` au bout de quelques secondes.

### Mise à jour

```bash
cd homelab-xp
git pull
docker compose up -d --build
```

Les services modifiés depuis l'interface et les icônes envoyées sont conservés : ils sont dans le volume Docker `homelab-xp-data`, pas dans l'image.

### Changer le port

Crée un fichier `.env` à côté de `docker-compose.yml` :

```bash
HOMELAB_XP_PORT=8080
```

puis `docker compose up -d`.

### Commandes utiles

```bash
docker compose logs -f          # journaux
docker compose restart          # redémarrer
docker compose down             # arrêter (les données restent dans le volume)
```

### Sauvegarde / restauration des services

```bash
# Sauvegarde → homelab-xp-data.tgz dans le dossier courant
docker run --rm -v homelab-xp-data:/data:ro -v "$PWD":/backup alpine \
  tar czf /backup/homelab-xp-data.tgz -C /data .

# Restauration
docker run --rm -v homelab-xp-data:/data -v "$PWD":/backup alpine \
  sh -c "tar xzf /backup/homelab-xp-data.tgz -C /data && chown -R 1001:1001 /data"
```

Pour repartir du catalogue par défaut : `docker compose down && docker volume rm homelab-xp-data && docker compose up -d`.

Tu préfères un dossier visible sur le serveur plutôt qu'un volume Docker ? Remplace dans `docker-compose.yml` la ligne `homelab-xp-data:/app/data` par `./data:/app/data`, puis donne ce dossier à l'utilisateur du conteneur : `mkdir -p data && sudo chown -R 1001:1001 data`.

### Ce que fait l'image

- Build en plusieurs étapes, image finale minimale : serveur Next.js *standalone* sur Node 24 (Alpine), sans les sources ni les dépendances de build.
- Exécution sous un utilisateur non-root (UID/GID 1001), système de fichiers en **lecture seule** sauf `/app/data` (volume) et `/tmp`, aucune capacité Linux, `no-new-privileges`.
- Healthcheck intégré, arrêt propre (`init`), journaux limités à 3 × 10 Mo.
- Seuls les fonds d'écran et polices du pack partent dans l'image (voir `.dockerignore`).

### Derrière un reverse proxy (Caddy, Traefik, Nginx Proxy Manager…)

- Le proxy doit transmettre l'en-tête `Host` d'origine (c'est le comportement par défaut de ces trois outils). Sinon, Next.js refuse l'enregistrement des services (protection CSRF des Server Actions).
- Si le bureau est servi en **HTTPS**, les services ouverts *dans une fenêtre* doivent l'être aussi (un navigateur refuse d'afficher du HTTP dans une page HTTPS) ; sinon, passe-les en « nouvel onglet ».

### PWA

Un manifest (`/manifest.webmanifest`) et une icône sont fournis. L'installation comme application (« Installer Homelab XP » dans Chrome/Edge) nécessite que le site soit servi en **HTTPS** (ou sur `localhost`) — à prévoir derrière un reverse proxy (Caddy, Traefik, Nginx Proxy Manager…).
