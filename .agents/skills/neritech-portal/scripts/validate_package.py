#!/usr/bin/env python3
"""Validação estática local; não instala nem executa dependências."""
from pathlib import Path
import json, re, csv, sys, ast
root=Path(__file__).resolve().parent.parent
expected={'SKILL.md','README.md','CHANGELOG.md','references/fontes-e-competencias.md','references/orquestracao-skills.md','references/cadeia-de-fornecimento.md','references/execucao.md','references/dominio-portal.md','references/engenharia-ux.md','references/seguranca.md','references/qa-homologacao.md','references/checkpoint.md','assets/catalogo-skills.json','assets/skills-lock.example.json','assets/uso-competencias.csv','assets/matriz-rastreabilidade.csv','assets/checkpoint.md','assets/avaliacao-skill.md','scripts/validate_package.py'}
errors=[]
for f in sorted(expected):
 p=root/f
 if not p.is_file() or p.stat().st_size==0: errors.append(f'Ausente/vazio: {f}')
if errors:
 print('\n'.join(errors)); sys.exit(1)
main=(root/'SKILL.md').read_text(encoding='utf-8')
m=re.match(r'^---\nname: ([a-z0-9-]+)\ndescription: ([^\n]+)\n---\n',main)
if not m or m.group(1)!=root.name or len(m.group(2))>1024: errors.append('Manifesto: nome/descrição inválidos')
for f in expected:
 p=root/f
 if p.suffix=='.md':
  for link in re.findall(r'\]\(([^)]+)\)',p.read_text(encoding='utf-8')):
   if link.startswith(('https://','http://','#')): continue
   target=(p.parent/link.split('#')[0]).resolve()
   if not target.is_relative_to(root) or not target.exists(): errors.append(f'{f}: referência inválida {link}')
 if p.suffix=='.json':
  try: json.loads(p.read_text(encoding='utf-8'))
  except ValueError as e: errors.append(f'{f}: {e}')
 if p.suffix=='.csv':
  with p.open(encoding='utf-8',newline='') as h:
   header=next(csv.reader(h),[])
   if not header or len(header)!=len(set(header)) or not all(header): errors.append(f'{f}: cabeçalho inválido')
 if p.suffix=='.py': ast.parse(p.read_text(encoding='utf-8'))
c=json.loads((root/'assets/catalogo-skills.json').read_text(encoding='utf-8'))['items']
if len(c)!=22 or len({x['id'] for x in c})!=22: errors.append('Catálogo: esperado 22 IDs únicos')
if errors: print('\n'.join(errors)); sys.exit(1)
print(f'PASS: {len(expected)} arquivos, manifesto, links locais, JSON, CSV, sintaxe Python e 22 competências. Validação estática somente.')
