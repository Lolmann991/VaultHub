#!/usr/bin/env bash
# Baut die Offline-Version für VaultHub. Aufruf: bash vault-build.sh /pfad/zum/spiel/
set -euo pipefail
dotnet publish src/ChipRoyale.Client/ChipRoyale.Client.csproj -c Release -o publish --nologo
cd publish/wwwroot
sed -i "s#<base href=\"/\" />#<base href=\"$1\" />#" index.html
grep -q "<base href=\"$1\"" index.html
# Vorkomprimierte Kopien enthalten noch den alten Pfad
rm -f index.html.br index.html.gz
