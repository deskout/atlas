# Atlas

Gestión del equipo (personas, ausencias, festivos, 1:1, conocimiento y formación), de su trabajo (proyectos, fichas de las aplicaciones, tareas y planificación) y de lo que sabe (el **Cerebro**: notas en Markdown). Las horas se imputan en otra herramienta, no aquí.

- `atlas_back/`: Spring Boot 3.2, Java 17, MyBatis, Liquibase y PostgreSQL. Puerto **8084**.
- `atlas_front/`: Angular 21 (standalone + signals). Puerto de desarrollo **4204**.

```
navegador ─▶ 127.0.0.1:4280 ─▶ frontend (nginx) ──/api──▶ backend (Spring Boot) ─▶ PostgreSQL del Mac
             └──────────────── Docker ───────────────────────────────┘             (host.docker.internal)
```

## Instalar en otro Mac

Requisitos: un runtime de Docker (Rancher Desktop con el motor **dockerd/moby**, OrbStack o Docker Desktop), PostgreSQL arrancado (17 o anterior, por el `pg_dump` de la imagen) y el GitHub CLI con sesión (`brew install gh && gh auth login`), porque el repo es privado.

```bash
gh repo clone deskout/atlas ~/atlas
cd ~/atlas && ./instalar.sh     # pide usuario/contraseña de Postgres, crea el .env y la BD, arranca y abre el navegador
```

El instalador crea **`~/Applications/Atlas.app`** (Launchpad, Spotlight, arrastrable al Dock): al abrirla arranca Docker si hace falta, arranca Atlas y lo muestra en su propia ventana, con el icono de Atlas en el Dock; pulsar el icono con la app abierta solo trae esa ventana al frente. La app se compila desde `mac/Atlas.swift` (hacen falta las Command Line Tools; sin ellas, abre Atlas en el navegador en modo app) y `./actualizar.sh` la vuelve a crear. Su log está en `~/Library/Logs/Atlas.log`; el código, en `mac/` (si mueves la carpeta de Atlas, vuelve a crearla con `./mac/crear_app.sh`).

**Actualizaciones**: al abrir Atlas.app busca commits nuevos en GitHub (sin red, o si tarda más de 15 s, arranca sin más). Si los hay, pregunta; con **Actualizar**, la app se cierra, `mac/actualizar_app.sh` arranca Docker y ejecuta `./actualizar.sh` (backup de las BD, `git pull`, reconstruir y volver a crear la app) y la vuelve a abrir con un aviso de **Actualizado** y las novedades. Si algo falla, avisa y la abre con la versión que había. Desde la terminal sigue valiendo `./actualizar.sh`. Los datos no viajan por git: para llevarlos de un Mac a otro, **Exportar/Importar** espacio.

## Instalar en Windows

Sin probar todavía en un Windows de verdad: si algo falla, el log está en `%LOCALAPPDATA%\Atlas\Atlas.log`.

Requisitos (todo con `winget` desde PowerShell, o con el instalador de cada web):

```powershell
winget install Docker.DockerDesktop        # o Rancher Desktop (motor dockerd/moby): winget install SUSE.RancherDesktop
winget install PostgreSQL.PostgreSQL.17    # 17 o anterior, por el pg_dump de la imagen; apunta la contraseña de "postgres"
winget install Git.Git GitHub.cli
gh auth login                              # el repo es privado; di que sí a autenticar Git con tus credenciales
```

Después, en una ventana nueva de PowerShell (para que vea el PATH nuevo):

```powershell
gh repo clone deskout/atlas $HOME\atlas
& $HOME\atlas\windows\instalar.cmd
```

El instalador pide usuario y contraseña de Postgres, crea el `.env` y la BD, construye Atlas y comprueba que el contenedor llega al Postgres de Windows. Si no llega (pasa con Rancher Desktop, cuya red de WSL no es `localhost` para Postgres), ofrece arreglarlo con permiso de administrador: añade a `pg_hba.conf` la red de WSL con contraseña, abre el puerto de Postgres en el firewall **solo para las interfaces de WSL** y reinicia el servicio de Postgres.

Al final crea el acceso directo **Atlas** en el menú Inicio y el escritorio (se puede anclar a la barra de tareas). Al abrirlo arranca Docker si hace falta, arranca Atlas y lo abre en una ventana propia de Edge (o Chrome) en modo app. Igual que en el Mac, antes busca actualizaciones en GitHub y pregunta; con **Sí**, una ventana enseña el progreso (`windows\actualizar_app.ps1` → `windows\actualizar.ps1`: backup de las BD, `git pull` y reconstruir) y Atlas se vuelve a abrir con las novedades. Para actualizar a mano: doble clic en `windows\actualizar.cmd`.

Los scripts están en `windows\` y funcionan con el PowerShell que trae Windows (5.1). Si mueves la carpeta de Atlas, vuelve a crear el acceso directo con `windows\crear_acceso.ps1`. El `.gitattributes` mantiene los saltos de línea correctos en un clon de Windows (LF en los `.sh` y en lo que entra en las imágenes de Docker).

## Arrancar con Docker (uso normal)

Requisitos: un runtime de Docker ([OrbStack](https://orbstack.dev) es el más ligero en Mac: `brew install orbstack`) y la BD `atlas` creada en el Postgres del Mac (desde pgAdmin, o `createdb atlas`).

```bash
cp .env.example .env          # usuario/contraseña de Postgres, puerto, carpeta de backups
docker compose up -d --build
open http://localhost:4280
```

Las tablas las crea Liquibase al arrancar el backend. Para actualizar tras cambiar código: `docker compose up -d --build`.

**Sin login**: Atlas solo se publica en `127.0.0.1` y nginx rechaza cualquier otro `Host`, así que solo se entra desde este Mac. Si algún día se expone a la red, hay que añadir autenticación antes (como Mewtwo).

## Desarrollo en local

Requisitos: Java 17, Maven y Node.

```bash
# Back (perfil dev: BD atlas en localhost con el usuario deskout)
cd atlas_back && mvn spring-boot:run

# Front
cd atlas_front && npm install && npm start   # http://localhost:4204 (/api va al 8084 por proxy.conf.json)
```

Tests del back: `mvn test`.

## Estructura de datos

Una sola BD con dos esquemas:

| Esquema | Contenido |
|---------|-----------|
| `team`  | Personas, ausencias, festivos, 1:1, skills (matriz de conocimiento) y objetivos de formación |
| `work`  | Proyectos y tareas |
| `tools` | Lo que guardan las herramientas del Cerebro (diagramas) |

El **Cerebro** no está en la BD: son ficheros `.md` en `BRAIN_DIR` (`./cerebro` por defecto, también en desarrollo):

```
cerebro/
  Común/            conocimiento general
  Proyectos/API/    una carpeta por proyecto, con su código (si cambia el código, la carpeta se renombra)
  .trash/           lo borrado desde Atlas (la misma papelera que usa Obsidian)
```

Se puede abrir tal cual en Obsidian («Abrir carpeta como vault») o copiar a otro sitio. Los `[[enlaces]]` funcionan igual en los dos. Si una nota cambia en disco mientras se edita en Atlas, Atlas no la pisa: avisa y deja elegir. Ojo: no entra en los backups de `pg_dump`; cópiala aparte (o tenla en iCloud, git…).

El trabajo referencia a las personas del equipo, nunca al revés. Los cambios de esquema van como changesets SQL nuevos en `atlas_back/src/main/resources/db/changelog/schemas/` (nunca se edita uno ya aplicado).

### Herramientas

En **Cerebro › Herramientas** hay un portal con utilidades. Cada una es una entrada en `atlas_front/src/app/tools/tools.ts` y una ruta bajo `/herramientas`.

- **Diagramas** (`/herramientas/diagramas`): diagramas de flujo con rectángulos/cuadrados, elipses/círculos, líneas y flechas, continuas o discontinuas. Las líneas que empiezan o acaban sobre una figura quedan enganchadas y la siguen al moverla. Se guardan solos en `tools.diagrams` (el JSON del editor), así que viajan con los backups y con Exportar/Importar espacio. Se exportan a PNG o SVG.
  Atajos: `V` seleccionar, `R` rectángulo, `O` elipse, `L` línea, `A` flecha, `D` continua/discontinua, `Mayús` cuadrado/círculo/45°, `Alt` sin rejilla, doble clic para escribir, `Espacio`+arrastrar para mover el lienzo, `⌘`+rueda para zoom, `⌘Z`/`⇧⌘Z`, `⌘C`/`⌘V`/`⌘D`, `Supr`.

- **Datos de prueba** (`/herramientas/datos-prueba`): genera datos con su control correcto, de 1 a 100 a la vez, y los copia uno a uno, todos (con tabuladores, para pegarlos en una hoja de cálculo) o en JSON. Todo se calcula en el navegador: no guarda nada. `?tipo=iban` abre un tipo directamente. Para añadir uno, su entrada en `tools/test-data/model/kinds.ts`.
  - **Documentos**: DNI, NIE, NIF K·L·M, CIF (por tipo de entidad), NIF-IVA, NSS (por provincia) y pasaporte.
  - **Datos bancarios**: IBAN español (por banco, con su BIC), IBAN de otros países (DE, BE, FR, IE, IT, NL, PT, GB, con su control nacional), CCC, BIC y tarjetas Visa/Mastercard/Amex (Luhn, caducidad y CVV).
  - **Personas**: persona completa (nombre, apellidos, sexo, nacimiento, DNI/NIE, email en dominios `example.*`, móvil, dirección, NSS e IBAN, todo de la misma provincia), teléfonos móviles y fijos, y direcciones.
  - **Vehículos y vivienda**: matrículas, referencias catastrales (urbanas y rústicas) y CUPS de luz y gas.
  - **Códigos**: EAN-13 y UUID v4.
  - El **validador** detecta el tipo de lo que se pegue y dice qué control debería tener.

## Espacios de trabajo

Para cambiar de cliente (hoy banca, mañana seguros) sin mezclar datos. Se gestionan en **Espacios** y se cambia con el selector de la barra lateral.

| Qué | Dónde |
|-----|-------|
| Lista de espacios (`core.workspaces`) y **festivos** (compartidos) | BD principal (`DB_NAME`, `atlas`) |
| Personas, ausencias, 1:1, conocimiento, proyectos, tareas de cada espacio | Una BD por espacio: la principal para el primero, `atlas_<nombre>` para los demás |
| Notas de **Común** (compartidas) | `cerebro/Común/` |
| Notas de proyectos de cada espacio | `cerebro/<Espacio>/` |

- Todo se guarda solo: cambiar de espacio no pierde nada.
- Un espacio nuevo crea su BD (hace falta que el usuario de Postgres pueda crear BD: `ALTER ROLE deskout CREATEDB`) con todas las tablas, vacías.
- **Exportar** descarga un `.zip` (`workspace.json`, `data.dump` de `pg_dump` y `cerebro/…` con sus notas). **Importar** crea un espacio nuevo con eso; si el nombre está cogido, le añade «(2)».
- Al borrar un espacio se borra su BD y sus notas van a `cerebro/.trash/`. El espacio abierto y el principal no se pueden borrar.
- La primera vez que arranca esta versión, lo que hubiera pasa a ser el espacio **«Principal»** (renómbralo) y sus notas de proyectos se mueven a `cerebro/Principal/`.
- Las migraciones (Liquibase) las lanza Atlas al arrancar, en la principal y en cada espacio.

## Cómo calcula las cosas

- **Días laborables y capacidad**: lunes a viernes, sin festivos ni ausencias. Cada persona tiene comunidad autónoma y municipio: los festivos nacionales le cuentan a todos, los autonómicos y locales solo a quien coincida. Las ausencias solicitadas cuentan como previstas; las rechazadas no.
- **Planificación**: las horas estimadas de cada tarea abierta se reparten entre los días laborables de su asignado, desde el inicio previsto (u hoy) hasta la fecha límite. Las vencidas caen hoy. La semana en curso solo cuenta desde hoy.
- **Bus factor**: una skill está en riesgo si la dominan (nivel ≥ 3) una persona o ninguna. Las sugerencias de formación proponen como mentor a quien más nivel tiene y menos mentorías lleva.
- **1:1**: cada persona tiene su frecuencia (14 días por defecto); se avisa cuando se pasa.

## Backups

El backend hace un `pg_dump` (formato custom) de la BD de cada espacio cada `BACKUP_EVERY_HOURS` horas, lo guarda en `BACKUP_DIR` (`./backups` por defecto) y conserva los `BACKUP_KEEP` últimos de cada BD. Desde la pantalla **Backups** se ve el estado y se puede lanzar uno a mano.

Restaurar:

```bash
pg_restore -h localhost -U deskout -d atlas --clean --if-exists backups/atlas_atlas_AAAAMMDD_HHMMSS.dump
```

`pg_dump` tiene que ser de la misma versión mayor que el servidor (o más nueva). La imagen trae el de Postgres 17; si actualizas Postgres, cambia `PG_CLIENT` en `atlas_back/Dockerfile`.

## Si el backend no conecta a Postgres desde Docker

`docker compose logs backend`. Lo habitual:

- **Contraseña**: si tu usuario de Postgres la tiene, ponla en `DB_PASSWORD`.
- **Postgres solo escucha en localhost**: Docker Desktop y OrbStack reenvían `host.docker.internal` al Mac, así que normalmente funciona tal cual. Si no, en `postgresql.conf` pon `listen_addresses = '*'`, en `pg_hba.conf` permite la red de Docker con contraseña (p. ej. `host all deskout 192.168.0.0/16 scram-sha-256`: `all` y no `atlas`, porque cada espacio tiene su BD; la IP exacta sale en el error del log) y reinicia Postgres (`brew services restart postgresql@17`). El firewall de macOS impide que eso quede abierto a la red si está activado.
