# Guía para el día de la toma de posesión

Hasta que tome posesión el nuevo Gobierno, la web se prueba en `release/0.1`: es la rama por defecto, la que publica Cloudflare y la que recibe las revisiones semanales. Los valores base todavía se pueden corregir.

El día que tome posesión, se pasa a `main`. Desde entonces, las bases quedan bloqueadas y solo cuenta lo que publique el nuevo Gobierno.

## Antes de empezar

- [ ] Haz la sesión de corrección de datos (datos de 2026, IDH, inflación… ver [pendientes.md](pendientes.md)). Después de este día, los valores base **no se pueden cambiar**.
- [ ] Comprueba que la última revisión semanal de `release/0.1` se ha fusionado y que la web en `govcontrol.pages.dev` está bien.

## Pasos

1. **Fecha de la toma de posesión.** En `release/0.1`, edita [data/gobierno.json](../data/gobierno.json):

   ```json
   "tomaPosesion": "AAAA-MM-DD",
   "presidente": "Nombre y apellidos",
   ```

   Con esa fecha, la revisión semanal empieza a mirar el BOE ese mismo día y rechaza cualquier evidencia anterior. Lo que publique el Gobierno en funciones no cuenta.

2. **Revisa `partidos`** en el mismo archivo. Si el Gobierno no es PP + Vox, para aquí: la decisión es borrar la web.

3. **Comprueba en local** que todo está en verde:

   ```sh
   npm run build
   npm run check
   ```

   Haz commit y push a `release/0.1`.

4. **Pasa `release/0.1` a `main`** con una pull request de `release/0.1` a `main`. Fusiónala con **Merge commit** o **Rebase**, no con squash, para conservar el historial. Es la última vez que entran cambios en los valores base.

5. **Rama por defecto.** Settings → General → **Default branch** → `main`. Desde ahora, la revisión de los sábados corre en `main` y abre sus pull requests contra `main`.

6. **Ruleset de `main`.** Créalo como dice el [paso 7 de configuracion-github.md](configuracion-github.md#7-ruleset-de-main-el-día-de-la-toma-de-posesión). Con él, «Validar datos» bloquea cualquier cambio en un valor base.

7. **Cloudflare Pages.** En el proyecto `govcontrol` → Settings → Builds & deployments → **Production branch** → `main`. Lanza un despliegue (o haz cualquier push a `main`) y comprueba la web.

8. **Primera revisión en `main`.** Actions → Revisión semanal → **Run workflow** desde `main`, sin fechas. Empezará el día de la toma de posesión. Comprueba que la pull request se abre contra `main` y se fusiona sola.

9. **Limpieza (opcional).** Puedes borrar o archivar el ruleset `Ramas release` y la rama `release/0.1`, o dejarlas para futuras pruebas.

## Si algo sale mal

- **La revisión mira semanas anteriores a la toma de posesión.** No debería: la fecha de `gobierno.json` lo impide. Comprueba que está en `main` y bien escrita.
- **«Validar datos» falla con «el bloque base no se puede cambiar».** Alguien ha tocado una base en `main`. Si fue un error, deshaz el cambio. Si de verdad hay que corregir un dato base, es una decisión editorial: documéntala y hazla con una pull request tuya, saltándote la regla con el bypass de administrador.
- **El auto-merge no se activa.** Revisa que «Allow auto-merge» está marcado y que el ruleset de `main` exige «Validar datos» con 0 aprobaciones.
