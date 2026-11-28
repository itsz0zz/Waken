# vendor/

Sous-modules git, aux versions fixées :

```bash
git submodule update --init --recursive
```

- `moonlight-common-c` (GPLv3) : le stream GameStream (Sunshine). Le podspec compile `src/`, `enet/` et `nanors/`.
- `chiaki-ng` v1.10.1 (AGPLv3) : PS5 et PS4, avec ses propres sous-modules nanopb, jerasure, gf-complete et curl 8.11.1.
- `mbedtls` v2.28.10 : la crypto de chiaki.
- `json-c` 0.17 (`json-c-0.17-20230812`) et `miniupnp` (`miniupnpc_2_2_8`) : la lecture à distance par Internet de chiaki,
  les versions que son CMake récupère.

La liste des fichiers compilés est dans `../Chiaki/sources.sh`, vérifiée par `../Chiaki/build-check.sh`.
