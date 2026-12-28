#!/bin/bash
# Builds the drivers that need it into build/. The languages and databases have to be there already,
# and from Ubuntu: libjackson2-databind-java libgoogle-gson-java jq sqlite3
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/java build/cs-src
go build -o build/role-go bench/programs/role.go
jars=/usr/share/java
javac -d build/java -cp "$jars/jackson-databind.jar:$jars/jackson-core.jar:$jars/jackson-annotations.jar:$jars/gson.jar" bench/programs/Role.java
cp bench/programs/cs/* build/cs-src/
dotnet build -v q -o build/cs build/cs-src
