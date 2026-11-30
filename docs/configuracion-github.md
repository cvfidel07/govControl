# Configuración de GitHub y Cloudflare

Pasos manuales de @cvfidel07, en orden. Lo que cambia el día de la toma de posesión está en [guia-toma-de-posesion.md](guia-toma-de-posesion.md).

## 1. Ajustes del repositorio

Settings → **General**:

- **Default branch:** `release/0.1` mientras dure la fase de pruebas. GitHub solo ejecuta la revisión programada de los sábados en la rama por defecto.
- **Pull Requests:** marca **Allow auto-merge**. Puedes dejar marcado **Automatically delete head branches** para que las ramas `revision/…` se borren al fusionarse.

Settings → **Actions → General**:

- **Workflow permissions:** Read repository contents and packages permissions.
- **Fork pull request workflows from outside collaborators:** Require approval for all outside collaborators.

## 2. GitHub App que abre las pull requests

1. Ve a tu perfil → Settings → Developer settings → GitHub Apps → **New GitHub App**.
   - **GitHub App name:** `govcontrol-bot`. Si está cogido, añade algo, como `govcontrol-bot-cv`.
   - **Homepage URL:** la del repositorio.
   - **Webhook:** desmarca **Active**.
   - **Repository permissions:** **Contents** en Read and write y **Pull requests** en Read and write. El resto, sin acceso.
   - **Where can this GitHub App be installed?:** Only on this account.
2. Al crearla, apunta el **App ID** y, abajo, pulsa **Generate a private key**. Se descarga un `.pem`.
3. En la página de la App → **Install App** → instálala **solo** en `govControl` (Only select repositories).
4. En el repositorio → Settings → **Secrets and variables → Actions** → New repository secret:
   - `GOVCONTROL_APP_ID`: el App ID;
   - `GOVCONTROL_APP_PRIVATE_KEY`: el contenido entero del `.pem`, con las líneas `-----BEGIN…` y `-----END…`.

   Después borra el `.pem` de tu PC.

## 3. Token de la suscripción de Claude

El token se genera desde una terminal de tu PC con Claude Code, no desde la web de claude.ai.

1. Abre una terminal (PowerShell o la de VS Code) en cualquier carpeta y ejecuta:

   ```sh
   claude setup-token
   ```

2. Se abre el navegador en claude.ai: inicia sesión con tu cuenta Pro y autoriza el acceso.
3. Vuelve a la terminal: allí aparece el token, que empieza por `sk-ant-oat…`. Cópialo entero.
4. En el repositorio → Settings → **Secrets and variables → Actions** → **New repository secret**: en **Name**, `CLAUDE_CODE_OAUTH_TOKEN`; en **Secret**, el token. No lo guardes en ningún otro sitio. Si caduca o lo pierdes, repite estos pasos y sustituye el secreto.
5. **No** crees también un secreto `ANTHROPIC_API_KEY`: si existe, se usaría la API de pago en lugar de tu suscripción.
6. **Opcional: elegir el modelo.** Si no haces nada, el análisis usa Claude Opus 5.5 (`claude-opus-5-5`). Para usar otro modelo, por ejemplo uno más ligero si el análisis gasta demasiado de tu límite semanal, crea una variable (no un secreto) en la misma página:
   - pestaña **Variables** (al lado de **Secrets**) → **New repository variable**;
   - **Name:** `MODELO_ANALISIS`;
   - **Value:** el id del modelo, por ejemplo `claude-sonnet-5-5` o `claude-haiku-5-5`.

   Ahora no hace falta: déjalo para cuando hayas medido el gasto de las primeras semanas.

## 4. Primera revisión a mano

El ruleset del paso 5 necesita que el check «Validar datos» se haya ejecutado al menos una vez, porque GitHub solo ofrece los checks que ha visto. Por eso, antes:

1. Actions → **Revisión semanal** → **Run workflow**. En **Use workflow from**, elige `release/0.1`. Rellena `desde` y `hasta` con una semana pasada, por ejemplo `2026-11-22` y `2026-11-28`.
2. Al terminar, habrá una pull request «Revisión semanal … (release/0.1)» contra `release/0.1`. En ella se ejecuta «Validar datos».
3. Sin ruleset, el auto-merge no se puede activar: el workflow lo avisa y deja la pull request abierta. Revísala y fusiónala a mano, o ciérrala si solo era una prueba.

## 5. Ruleset de la rama de pruebas (`release/*`)

Settings → **Rules → Rulesets** → **New ruleset** → **New branch ruleset**. Campo por campo:

| Campo | Qué poner | Por qué |
| --- | --- | --- |
| **Ruleset Name** | `Ramas release` | Solo es un nombre |
| **Enforcement status** | `Active` | `Disabled` lo deja sin efecto |
| **Bypass list** → **Add bypass** | Marca **Repository admin** y, en su desplegable, **Always allow** | Así tú puedes seguir subiendo directamente a `release/0.1`, por ejemplo para corregir los valores base. La GitHub App no se añade: sus pull requests tienen que pasar el check |
| **Target branches** → **Add target** → **Include by pattern** | `release/*` | Se aplica a `release/0.1` y a las que vengan |

En **Rules**, **Branch rules**:

| Regla | Marcar | Notas |
| --- | --- | --- |
| Restrict creations | No | |
| Restrict updates | No | |
| **Restrict deletions** | **Sí** | Nadie puede borrar la rama por error |
| Require linear history | No | |
| Require merge queue | No | |
| Require deployments to succeed | No | |
| Require signed commits | No | |
| Require a pull request before merging | No | En pruebas subes directamente; las pull requests de la App ya pasan por el check |
| **Require status checks to pass** | **Sí** | Es lo que hace funcionar el auto-merge |
| ↳ Require branches to be up to date before merging | No | Con una sola pull request por semana no hace falta |
| ↳ Do not require status checks on creation | Sí | Para poder crear nuevas ramas `release/…` |
| ↳ **Add checks** | Busca `Validar datos` y añádelo | Si no aparece, haz antes el paso 4. Si aparece dos veces, elige el que tiene como fuente **GitHub Actions** |
| **Block force pushes** | **Sí** | Protege el historial |
| Require code scanning results | No | |
| Require code quality results | No | |
| Automatically request Copilot code review | No | |

Pulsa **Create**. A partir de ahí, las pull requests de la revisión semanal en `release/0.1` se fusionan solas cuando «Validar datos» pasa.

## 6. Cloudflare Pages

1. Workers & Pages → **Create** → Pages → **Connect to Git** → elige `govControl`.
2. **Project name:** `govcontrol`.
3. **Production branch:** `release/0.1` mientras dure la fase de pruebas.
4. **Framework preset:** Astro. **Build command:** `npm run build`. **Build output directory:** `dist`.
5. **Environment variables:** `NODE_VERSION` = `24`.

Cada push a `release/0.1` se publica en `govcontrol.pages.dev`, y el resto de ramas tienen su URL de preview.

## 7. Ruleset de `main` (el día de la toma de posesión)

Se crea igual que el del paso 5, con estas diferencias:

| Campo o regla | Qué poner |
| --- | --- |
| Ruleset Name | `Rama main` |
| Bypass list | **Repository admin**, con **For pull requests only**: puedes fusionar tus pull requests, pero no subir directamente |
| Target branches | **Include default branch** (cuando `main` sea la rama por defecto) o **Include by pattern** `main` |
| **Require a pull request before merging** | **Sí**, con **Required approvals = 0**. Si pones 1, el auto-merge esperará a que apruebes cada pull request semanal |
| ↳ Allowed merge methods | Deja al menos **Squash**, que es el que usa la revisión semanal |
| Require status checks to pass | Sí, con `Validar datos`. En `main`, además, comprueba que no cambie ningún valor base |
| Restrict deletions y Block force pushes | Sí |
