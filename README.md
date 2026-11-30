# Movies Recommender

Una aplicación para explorar un catálogo de películas, valorar unas cuantas y comparar qué recomienda cada algoritmo. Está pensada para demostraciones de sistemas de recomendación y se puede usar con el catálogo, los pósteres y los modelos guardados en local.

El catálogo parte de MovieLens 32M y se enriquece con TMDB. La demo compara cinco estrategias: popularidad, similitud de contenido con TF-IDF, KNN por película, KNN por usuario y factorización matricial con sesgos.

## Preparar una demo

Desde la raíz del repositorio, con Python y Docker Compose disponibles:

```bash
python manage.py
```

El gestor permite ajustar el directorio de datos y los puertos, introducir el token de TMDB, generar el catálogo, construir los modelos y arrancar la API y la web. El orden es importante: primero el dataset, después los modelos. Si reconstruyes el dataset, vuelve a construir los modelos para que utilicen el mismo catálogo.

La [configuración recomendada](Docs/configuracion-recomendada-es.md) recorre todo el proceso. La [guía del gestor](Docs/guia-cli-es.md) explica cómo reanudar una preparación, comprobar artefactos y consultar los registros.

## Para desarrollo

- [Backend](Backend/README.md) contiene la API FastAPI, los pipelines y las instrucciones para trabajar con MovieLens y TMDB. El punto de entrada para pedir recomendaciones es `POST /recommendations`.
- [Frontend](Frontend) contiene la aplicación React y Vite que muestra el catálogo, recoge valoraciones y consulta la API.
- [compose.dev.yaml](compose.dev.yaml) define el entorno de desarrollo y [compose.yaml](compose.yaml) la instalación con imágenes publicadas.

Para entregar la demo sin clonar el código, ejecuta `python scripts/build_deployment_package.py`. El paquete se genera en `dist/MoviesRecommender/` y se maneja con `python manage.pyz`. El catálogo y los modelos se preparan en la instalación que lo recibe.
