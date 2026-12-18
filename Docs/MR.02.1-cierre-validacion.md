# MR.02.1 — Cierre de validación y preparación para publicación

**Fecha de validación:** 18-12-2026
**Rama:** `fix/security-hardening`
**Resultado:** preparada con restricciones documentadas. No se ha hecho commit, push, merge ni publicación.

## Resumen

MR.02 y MR.02.1 dejan las imágenes candidatas funcionales, con las vulnerabilidades originales de las dependencias Python de la aplicación corregidas y las pruebas funcionales superadas. Las imágenes API y dataset mantienen 49 hallazgos HIGH de paquetes Debian sin corrección disponible para Debian 13/Trixie en la fecha del escaneo. La evaluación de exposición y las medidas de contención están detalladas abajo. Trivy informa además de un HIGH de `setuptools` presente solo en un SBOM de terceros: el paquete no está instalado en la imagen final.

La aplicación está **preparada con restricciones** para integrar y publicar. El equipo debe aceptar el riesgo residual de Debian y el nivel de reproducibilidad descrito antes de publicar. Las etiquetas candidatas se probaron localmente; no se han enviado a Docker Hub.

## Imágenes finales probadas

| Servicio | Etiqueta candidata | ID de imagen | Plataforma | Escaneo final |
|---|---|---|---|---|
| API | `mariogijon/movies-recommender-api:mr02-candidate` | `sha256:46398abeb5bcdd56f16bb111af02e456b3c93d865c532522551ce3e68da8e9fc` | `linux/amd64` | 0 CRITICAL, 49 HIGH, 66 MEDIUM, 68 LOW, 15 UNKNOWN (SO Debian); un HIGH adicional solo en SBOM de terceros |
| Dataset | `mariogijon/movies-recommender-dataset:mr02-candidate` | `sha256:1d5288c56ce5f2a5fe2a0fde98355dd075030fac439f1995bc8964ba2e85e480` | `linux/amd64` | Igual que API |
| Frontend | `mariogijon/movies-recommender-frontend:mr02-candidate` | `sha256:87e6ebfe4af456761f925ab45a7dda99ef5699c3fb7174dbe8771568af623ee6` | `linux/amd64` | 0 vulnerabilidades |

Los informes JSON completos recuperados y los escaneos finales están en `/tmp/mr02-scans/` para consulta local. Se conserva aquí el resumen necesario para revisión sin añadir informes voluminosos al repositorio. Trivy usó la base actualizada el 18-12-2026. Los resultados por imagen API y dataset son los mismos en su componente Debian.

## Vulnerabilidades

### Recuento antes y después

| Imagen/componente | Antes | Final | Variación / nota |
|---|---:|---:|---|
| API, total CRITICAL/HIGH comunicado en el informe original | 9 CRITICAL / 104 HIGH | 0 CRITICAL / 49 HIGH Debian | Corregidas las vulnerabilidades CRITICAL y las HIGH de paquetes Python; permanecen 49 entradas de Debian (13 CVE distintos) |
| API, paquetes Python de aplicación | Pillow 12.3.0: 5 CRITICAL y múltiples HIGH; Starlette 0.47.3: varios HIGH; FastAPI y otras dependencias transitivas | 0 HIGH/CRITICAL instalados | FastAPI 0.137.2, Starlette 1.3.1, Pillow 13.0.0 y lock de dependencias |
| Dataset, informe original | No recuperado | 0 CRITICAL / 49 HIGH Debian | No es posible calcular delta fiable; informe final disponible |
| Frontend | 3 CRITICAL / 77 HIGH | 0 | Imagen final sin hallazgos en Trivy |

Los fallos de Pillow y Starlette comunicados originalmente por la UJA quedan corregidos en las versiones candidatas. También se actualizó `certifi` de 2026.7.22 a 2026.11.20. No se localizaron en el repositorio los identificadores exactos del mensaje original de UJA; esta comprobación se basa en los paquetes y CVE del escaneo inicial recuperado.

### Los 49 HIGH Debian por imagen

Son 13 CVE distribuidos entre 22 paquetes (49 combinaciones CVE/paquete):

| Paquete(s) | CVE | Entradas | Estado Debian 13/Trixie y posible impacto |
|---|---|---:|---|
| `bsdutils`, `libblkid1`, `liblastlog2-2`, `libmount1`, `libsmartcols1`, `libuuid1`, `login`, `mount`, `util-linux` (`2.41.5-0+deb13u1`) | CVE-2026-76642, CVE-2026-78408, CVE-2026-78409, CVE-2026-78410 | 36 | Vulnerable/no DSA en Trixie al escanear. Las rutas reportadas implican hooks privilegiados de mount, fuga de privilegios de cgroup en `nsenter` o redirecciones de rutas/symlinks de montajes restringidos. La aplicación no ejecuta esos comandos por petición ni corre como root; `/usr/bin/mount` y `nsenter` existen, por lo que un acceso local con permisos suficientes seguiría siendo relevante. |
| `libncursesw6`, `libtinfo6`, `ncurses-base`, `ncurses-bin` (`6.5+20250216-2`) | CVE-2025-69720 | 4 | Trixie vulnerable; corrección disponible en ramas posteriores, sin actualización Trixie identificada. Desbordamiento de pila en `infocmp`, una utilidad local que la API no invoca. |
| `libsqlite3-0` (`3.46.1-7+deb13u2`) | CVE-2026-119373, CVE-2026-119374, CVE-2026-119379, CVE-2026-119586 | 4 | Sin corrección Trixie identificada. Una de las vulnerabilidades afecta a `.recover` de la CLI `sqlite3`, que no está instalada; las restantes requieren uso de código SQLite con datos manipulados. La aplicación lee artefactos SQLite locales, no recibe bases ni changesets de usuarios. Sustituir los artefactos por datos hostiles continúa siendo un riesgo en la frontera de confianza local. |
| `libsystemd0`, `libudev1` (`257.13-1~deb13u1`) | CVE-2026-16742 | 2 | Trixie vulnerable/no DSA menor; asociada a elevación local en `systemd-homed`. `systemd-homed` no se ejecuta en estos contenedores. |
| `libacl1` (`2.3.2-2+b1`) | CVE-2026-54369 | 1 | Sin actualización Trixie identificada; ruta de symlink en operaciones ACL privilegiadas. La aplicación no usa estas operaciones. |
| `dpkg` (`1.22.22`) | CVE-2026-91094 | 1 | Trixie vulnerable/no DSA menor; traversal al desempaquetar fuentes con quilt. No hay instalación/desempaquetado de paquetes en tiempo de petición. |
| `perl-base` (`5.40.1-6+deb13u1`) | CVE-2026-9538 | 1 | Trixie pospuesta como menor; denegación de servicio en `Archive::Tar`. No se procesa tar de usuario ni se usa Perl en el servicio. |

Estados contrastados con el [Debian Security Tracker](https://security-tracker.debian.org/tracker/). Fichas: [CVE-2025-69720](https://security-tracker.debian.org/tracker/CVE-2025-69720), [CVE-2026-119373](https://security-tracker.debian.org/tracker/CVE-2026-119373), [CVE-2026-119374](https://security-tracker.debian.org/tracker/CVE-2026-119374), [CVE-2026-119379](https://security-tracker.debian.org/tracker/CVE-2026-119379), [CVE-2026-119586](https://security-tracker.debian.org/tracker/CVE-2026-119586), [CVE-2026-16742](https://security-tracker.debian.org/tracker/CVE-2026-16742), [CVE-2026-54369](https://security-tracker.debian.org/tracker/CVE-2026-54369), [CVE-2026-76642](https://security-tracker.debian.org/tracker/CVE-2026-76642), [CVE-2026-78408](https://security-tracker.debian.org/tracker/CVE-2026-78408), [CVE-2026-78409](https://security-tracker.debian.org/tracker/CVE-2026-78409), [CVE-2026-78410](https://security-tracker.debian.org/tracker/CVE-2026-78410), [CVE-2026-91094](https://security-tracker.debian.org/tracker/CVE-2026-91094), [CVE-2026-9538](https://security-tracker.debian.org/tracker/CVE-2026-9538).

Se aplicó `apt-get upgrade` durante la construcción y se escanearon las imágenes resultantes. No había correcciones disponibles en los paquetes Trixie consultados. Revisamos la alternativa de la misma familia `python:3.12-slim-bookworm`; no se eligió: implicaría retroceder una versión mayor de Debian solo para reducir algunos hallazgos y seguirían existiendo vulnerabilidades en otros paquetes. No se cambió de distribución ni arquitectura. Los paquetes Debian restantes forman parte del sistema/stdlib o no se pueden retirar sin afectar dependencias; no se justifica eliminarlos a ciegas.

Trivy muestra también 1 HIGH, 1 MEDIUM y 1 LOW para `setuptools 70.3.0`, identificados únicamente mediante SBOM de terceros, sin ruta de archivo. `python -m pip show setuptools` confirma que no está instalado y no hay ficheros `setuptools` bajo `/usr/local/lib/python3.12`. Trivy advierte que SBOM de terceros pueden producir detecciones inexactas. No se añadió el paquete para silenciar el hallazgo. Se conserva como limitación del escáner, no como dependencia vulnerable presente.

### Reproducibilidad

- API: imagen base fijada a `python:3.12-slim` mediante digest de manifiesto `sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016`.
- `Backend/requirements.lock` fija las 43 versiones del entorno runtime, incluida `pip 26.3.1`; la actualización de pip elimina sus seis hallazgos HIGH del escaneo anterior. Las versiones de FastAPI, Starlette y Pillow son compatibles con los modelos y artefactos actuales según las pruebas.
- Las dependencias de pytest se instalaron solo en un contenedor temporal de pruebas, no en la imagen de producción.
- El lock fija versiones, pero aún no hashes de artefactos. Además, `apt-get upgrade` depende del estado del repositorio Debian al construir; por ello la imagen no es plenamente bit a bit reproducible aunque la base Python esté fijada por digest.

## Pruebas automatizadas

| Área | Resultado |
|---|---|
| Backend con Python 3.12 y dependencias runtime de la imagen final | `139 passed`, 57 subtests; 2 avisos de deprecación de Starlette/httpx `TestClient` |
| Frontend `bun test` | 14 pruebas pasadas, 0 fallidas, 49 aserciones |
| Frontend ESLint | Correcto. `.vite/**` se excluye mediante `globalIgnores`; no se deshabilitaron reglas. |
| Frontend build | Correcto con Vite 8.0.16; JS 219.69 kB, CSS 65.84 kB |
| Tipos/sintaxis | No hay fuentes TypeScript/TSX; lint y compilación Vite verifican el código existente |

Las pruebas frontend contenían tres expectativas estáticas desfasadas respecto al refactor de interfaz ya presente. Se actualizaron para comprobar la clase dinámica del encabezado sticky, el `scrollRef` actual y el resumen del perfil. La lógica de producto no se cambió para acomodar esas pruebas.

## Comparación API original y candidata

Se ejecutaron la imagen API original (`sha256:8467dd7d1c2ecb0cb3f60dc537227a246a1aed2d0b03065cec40f9f80bf705d5`) y la candidata final en puertos/contenedores aislados, ambas con el mismo `data/` montado en solo lectura. Se compararon dos perfiles representativos por Popularity, TF-IDF, Item KNN, User KNN y Biased Matrix Factorization: 10 solicitudes exitosas.

| Algoritmo | ID y orden | Puntuaciones y match percentage | Estructura |
|---|---|---|---|
| Popularity | Idénticos | Diferencia máxima 0.0 | Idéntica |
| TF-IDF | Idénticos | Diferencia máxima 0.0 | Idéntica |
| Item KNN | Idénticos | Diferencia máxima 0.0 | Idéntica |
| User KNN | Idénticos | Diferencia máxima 0.0 | Idéntica |
| Biased Matrix Factorization | Idénticos | Diferencia máxima 0.0 | Idéntica |

Se cotejaron campos de respuesta, diez resultados, IDs y orden. La diferencia fue exactamente cero, así que no hizo falta aplicar tolerancia; `1e-8` sería una tolerancia conservadora si el hardware/BLAS variase en otra plataforma. Se cargaron también, sin modificar datos, las variantes `item_knn` `top_k_50_min_support_25` y `top_k_200_min_support_25`, y las variantes `biased_mf` `factors_32_epochs_100_lr_0_005_reg_0_02` y `factors_64_epochs_20_lr_0_005_reg_0_05`; todas devolvieron recomendaciones correctamente.

La interfaz sigue ofreciendo solo Popularity y TF-IDF; ambos se validaron desde Playwright. No se añadió ningún algoritmo a la interfaz.

## Validación visual y funcional

Playwright usó la imagen frontend candidata y la API candidata final. Se comprobó catálogo inicial y carga de pósteres, navegación y perfil, valoración de cuatro películas, generación de recomendaciones, resultados TF-IDF e Item KNN, estado de carga y estado de error. Las solicitudes normales a `/api/movies/public-catalog` y `/api/recommendations` respondieron 200; no hubo errores de consola en la ruta normal. El estado de error se verificó abortando deliberadamente una solicitud en el navegador.

En móvil, viewport de 390 × 844: `scrollWidth=390`, sin desbordamiento horizontal, y cinco resultados visibles.

Evidencias:

- [Catálogo de escritorio](evidence/mr02-catalog-desktop.png)
- [Recomendación TF-IDF en escritorio](evidence/mr02-tfidf-desktop.png)
- [Recomendación Item KNN en escritorio](evidence/mr02-item-knn-desktop.png)
- [Recomendación Item KNN en móvil](evidence/mr02-item-knn-mobile.png)
- [Estado de error controlado](evidence/mr02-error-desktop.png)

## Gestor y paquete autónomo

En un directorio temporal se verificaron `manage.py`, el generador del paquete, Compose y el arranque interactivo de primera ejecución. La configuración renderizada con perfiles dataset y frontend apunta a las tres etiquetas `mr02-candidate`; se generó el archivo ejecutable autónomo y su menú inicial pudo crear configuración sin tocar datos del repositorio. El arranque API y healthcheck se validaron con el contenedor final. No se inició un contenedor dataset sobre el directorio original para evitar cualquier escritura accidental.

Las imágenes publicadas previamente API, dataset y frontend eran `linux/amd64` (más manifiestos `unknown/unknown` de attestation), sin otras arquitecturas ejecutables. Las tres candidatas conservan `linux/amd64`; no se perdió soporte publicado.

## Integridad de datos y estado local

La verificación SHA-256 final coincide con la lista de referencia previa: **3.303 entradas**, ninguna diferencia, alta o ausencia. Las comparaciones API y artefactos se ejecutaron con los datos originales montados en solo lectura. No se regeneraron datasets ni se reentrenaron modelos.

Servicios locales activos y operativos:

- Frontend: <http://127.0.0.1:25173>
- API: <http://127.0.0.1:28014>

Los contenedores `movies-mr02-frontend-1` y `movies-mr02-api-1` siguen activos; el healthcheck de API está healthy. No se detuvieron servicios de otros proyectos.

## Archivos y propuesta de integración

Cambios de seguridad/validación de este hito: `Backend/Dockerfile`, `Backend/requirements.txt`, nuevo `Backend/requirements.lock`, `Frontend/Dockerfile`, `Frontend/eslint.config.js` y `Frontend/src/shared/scroll/scrollArchitecture.test.js`; este informe y `Docs/evidence/` guardan documentación/evidencias.

Cambios previos de interfaz preservados, no atribuibles a MR.02.1: `Frontend/src/App.jsx`, `Frontend/src/features/movies/components/RatedMoviesControls.jsx`, `RatedMoviesStep.jsx`, `Frontend/src/features/recommendations/components/RecommendationControls.jsx`, `RecommendationsStep.jsx`, `strategies.js`, `Frontend/src/styles/global.css`, y los nuevos `FriendlyEmptyState.jsx` y `ProfileResetDialog.jsx`.

**Propuesta:** integrar los cambios de seguridad en un commit/revisión diferenciados de las modificaciones locales previas de interfaz; revisar/aceptar explícitamente el riesgo residual Debian y decidir si se exige añadir hashes al lock antes de crear tags de publicación. Tras autorización, publicar las imágenes por sus tags acordados. Hasta entonces, no se hace commit, merge, push ni publicación.
