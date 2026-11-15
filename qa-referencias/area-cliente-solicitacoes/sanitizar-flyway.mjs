import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('./evidencias/', import.meta.url);
const rawLog = new URL('backend.log', dir);
const evidence = new URL('flyway-aplicacao.txt', dir);
const source = readFileSync(rawLog, 'utf8').split(/\r?\n/);
const patterns = [
  /The following 1 profile is active/,
  /Database: jdbc:postgresql:\/\/localhost:5434\/nerisys/,
  /Successfully validated 348 migrations/,
  /Current version of schema "public": 367/,
  /Migrating schema "public" to version "368 - adicionar status recusado agendamento"/,
  /Successfully applied 1 migration to schema "public", now at version v368/,
  /Migração do Flyway concluída com sucesso/
];
const selected = source.filter(line => patterns.some(pattern => pattern.test(line)));
if (selected.length !== 8) throw new Error(`Esperadas 8 linhas Flyway; encontradas ${selected.length}`);
writeFileSync(evidence, `${selected.join('\n')}\n`, 'utf8');
console.log(`Evidência Flyway sanitizada: ${selected.length} linhas.`);
