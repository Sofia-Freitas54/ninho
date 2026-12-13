// Gera os tipos TypeScript da API a partir do OpenAPI do FastAPI.
//
//   npm run gen:api          baixa o contrato da API no ar (OPENAPI_URL) e gera os tipos
//   npm run gen:api:check    confere se src/api/schema.d.ts bate com src/api/openapi.json (CI)
//
// OPENAPI_URL padrão: http://localhost:8000/openapi.json (no Docker: http://api:8000/...)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import openapiTS, { astToString } from 'openapi-typescript';

const root = new URL('../src/api/', import.meta.url);
const specFile = new URL('openapi.json', root);
const typesFile = new URL('schema.d.ts', root);
const check = process.argv.includes('--check');

const HEADER = '// Gerado por `npm run gen:api` a partir do OpenAPI da API. Não edite à mão.\n\n';

async function loadSpec() {
  if (check) return readFile(specFile, 'utf8');
  const url = process.env.OPENAPI_URL ?? 'http://localhost:8000/openapi.json';
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(`Não consegui falar com a API em ${url}. Ela está no ar?`);
  }
  if (!response.ok) throw new Error(`A API respondeu ${response.status} em ${url}`);
  const spec = JSON.stringify(await response.json(), null, 2) + '\n';
  await writeFile(specFile, spec);
  return spec;
}

const spec = await loadSpec();
const types = HEADER + astToString(await openapiTS(JSON.parse(spec)));

if (check) {
  const current = await readFile(typesFile, 'utf8').catch(() => '');
  if (current !== types) {
    console.error(
      'src/api/schema.d.ts está desatualizado em relação a src/api/openapi.json. Rode npm run gen:api.',
    );
    process.exit(1);
  }
  console.log('Tipos da API em dia.');
} else {
  await writeFile(typesFile, types);
  console.log(`Tipos gerados em ${fileURLToPath(typesFile)}`);
}
