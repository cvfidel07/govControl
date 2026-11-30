# Guía para el día de la toma de posesión

Hasta que tome posesión el nuevo Gobierno, la web se prueba en `release/0.1`: es la rama por defecto, la que publica Cloudflare y la que recibe las revisiones semanales. Los valores base todavía se pueden corregir.

El día que tome posesión, se pasa a `main`. Desde entonces, las bases quedan bloqueadas y solo cuenta lo que publique el nuevo Gobierno.

## Antes de empezar

- [ ] Haz la sesión de corrección de datos (datos de 2026, IDH, inflación… ver [pendientes.md](pendientes.md)). Después de este día, los valores base **no se pueden cambiar**.
- [ ] Comprueba que la última revisión semanal de `release/0.1` se ha fusionado y que la web en `govcontrol.pages.dev` está bien.
- [ ] No lo hagas un sábado por la mañana: la revisión semanal podría fusionar una pull request a mitad del proceso.

## Pasos

1. **Fecha de la toma de posesión.** En `release/0.1`, edita [data/gobierno.json](../data/gobierno.json):

   ```json
   "tomaPosesion": "AAAA-MM-DD",
   "presidente": "Nombre y apellidos",
   ```

   Con esa fecha, la revisión semanal empieza a mirar el BOE ese mismo día y rechaza cualquier evidencia anterior. Lo que publique el Gobierno en funciones no cuenta.

   Desde este momento, **el build falla** mientras quede alguna promesa con una evidencia anterior a esa fecha. Es lo esperado: lo arregla el paso 3.

2. **Revisa `partidos`** en el mismo archivo. Si el Gobierno no es PP + Vox, para aquí: la decisión es borrar la web.

3. **Limpia lo que dejaron las pruebas.** Las revisiones semanales de la fase de pruebas han añadido evidencias del BOE del Gobierno saliente y sus informes. Nada de eso debe llegar a `main`. Primero mira qué se va a cambiar, sin escribir nada:

   ```sh
   npm run limpiar-pruebas -- --simular
   ```

   Después aplícalo:

   ```sh
   npm run limpiar-pruebas
   ```

   - Quita las evidencias automáticas (`origen: revision-…`) anteriores a la toma de posesión y devuelve a «pendiente» las promesas que se quedan sin ninguna.
   - Borra los informes de `data/revisiones/` de la fase de pruebas. La primera revisión en `main` empezará el día de la toma de posesión.
   - **No toca los indicadores:** sus datos son del país, no del Gobierno, y su base no cambia.
   - **Revisa a mano lo que te señale:**
     - promesas que conservan otras evidencias: comprueba que su estado sigue teniendo sentido;
     - evidencias puestas a mano anteriores a la toma de posesión: la orden no las quita. Bórralas tú y, si la promesa se queda sin evidencias, ponla en `pendiente`. Si no, el build seguirá fallando.

   Revisa el resultado con `git diff`.

4. **Comprueba en local** que todo está en verde:

   ```sh
   npm run build
   npm run check
   ```

   Haz commit y push a `release/0.1`.

5. **Pasa `release/0.1` a `main`** con una pull request de `release/0.1` a `main`. Fusiónala con **Merge commit** o **Rebase**, no con squash, para conservar el historial. Es la última vez que entran cambios en los valores base.

6. **Rama por defecto.** Settings → General → **Default branch** → `main`. Desde ahora, la revisión de los sábados corre en `main` y abre sus pull requests contra `main`.

7. **Ruleset de `main`.** Créalo como dice el [paso 7 de configuracion-github.md](configuracion-github.md#7-ruleset-de-main-el-día-de-la-toma-de-posesión). Con él, «Validar datos» bloquea cualquier cambio en un valor base.

8. **Cloudflare Pages.** En el proyecto `govcontrol` → Settings → Builds & deployments → **Production branch** → `main`. Lanza un despliegue (o haz cualquier push a `main`) y comprueba la web.

9. **Primera revisión en `main`.** Actions → Revisión semanal → **Run workflow** desde `main`, sin fechas. Empezará el día de la toma de posesión. Comprueba que la pull request se abre contra `main` y se fusiona sola.

10. **Ruleset y rama de pruebas.** El ruleset `Ramas release` (paso 5 de la configuración) solo afecta a las ramas `release/*`. No protege `main` ni hace falta cambiarlo para que `main` funcione. Elige una de estas dos opciones:
   - **Dejarlo** si quieres seguir usando ramas `release/…` para probar cambios grandes antes de llevarlos a `main`. No hay riesgo: lo que se toque en esas ramas solo llega a `main` por pull request, y ahí «Validar datos» comprueba los valores base.
   - **Desactivarlo o borrarlo** si no vas a volver a usarlas. Ve a Settings → Rules → Rulesets → `Ramas release` y pon **Enforcement status** en `Disabled`, o borra el ruleset. Después borra la rama `release/0.1` (Code → Branches).

   Hazlo después de los pasos 6 y 8: mientras `release/0.1` sea la rama por defecto o la de producción de Cloudflare, no la borres.

## Si algo sale mal

- **El build falla con «anterior a la toma de posesión».** Queda alguna evidencia del Gobierno saliente. Ejecuta `npm run limpiar-pruebas` y, si lo que queda son evidencias puestas a mano, quítalas tú (paso 3).

- **La revisión mira semanas anteriores a la toma de posesión.** No debería: la fecha de `gobierno.json` lo impide. Comprueba que está en `main` y bien escrita.
- **«Validar datos» falla con «el bloque base no se puede cambiar».** Alguien ha tocado una base en `main`. Si fue un error, deshaz el cambio. Si de verdad hay que corregir un dato base, es una decisión editorial: documéntala y hazla con una pull request tuya, saltándote la regla con el bypass de administrador.
- **El auto-merge no se activa.** Revisa que «Allow auto-merge» está marcado y que el ruleset de `main` exige «Validar datos» con 0 aprobaciones.
