import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = 'http://127.0.0.1:8080/api';
const stamp = 'CAD-' + randomUUID().slice(0, 8);
const checks = [];

async function login(empresa, email, senha) {
  assert.ok(email && senha, 'Informe as credenciais fictícias de homologação.');
  const resposta = await fetch(base + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': String(empresa) },
    body: JSON.stringify({ email, senha }),
  });
  assert.equal(resposta.status, 200, 'Login da oficina ' + empresa);
  return (await resposta.json()).accessToken;
}

async function verificar(nome, oficina, method, rota, body, status, confira = () => {}) {
  const inicio = performance.now();
  try {
    const resposta = await fetch(base + '/v1/recursos' + rota, {
      method, headers: {
        ...(oficina ? { Authorization: 'Bearer ' + oficina } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.ok([status].flat().includes(resposta.status), 'HTTP ' + resposta.status + ', esperado ' + status);
    const texto = await resposta.text();
    const conteudo = texto ? JSON.parse(texto) : {};
    confira(conteudo.data);
    checks.push({ nome, status: resposta.status, ms: Math.round(performance.now() - inicio), ok: true });
    return conteudo.data;
  } catch (error) {
    checks.push({ nome, erro: error.message, ok: false });
    return undefined;
  }
}

try {
  const a = await login(1, process.env.CAD_QA_EMAIL_A, process.env.CAD_QA_SENHA_A);
  const b = await login(2, process.env.CAD_QA_EMAIL_B, process.env.CAD_QA_SENHA_B);
  const descricao = stamp + " Mecânica d'óleo";
  const subdesc = "Freios d'água";
  const area = await verificar('Área e subárea opcionais, normalização e acentos', a, 'POST', '/areas',
    { descricao: '  ' + descricao + '  ', subareas: [{ descricao: ' ' + subdesc + ' ' }] }, 200,
    data => { assert.equal(data.descricao, descricao); assert.equal(data.subareas[0].descricao, subdesc); assert.equal(data.ativo, true); });
  assert.ok(area, 'Área de referência');
  const areaId = '/areas/' + area.id;
  const sub = area.subareas[0];
  await verificar('Área sem descrição', a, 'POST', '/areas', { descricao: ' ' }, 422);
  await verificar('Área acima do limite', a, 'POST', '/areas', { descricao: 'x'.repeat(201) }, 422);
  await verificar('Área com descrição no limite', a, 'POST', '/areas', { descricao: stamp + 'x'.repeat(200 - stamp.length) }, 200);
  await verificar('Área duplicada com descrição em maiúsculas', a, 'POST', '/areas', { descricao: descricao.toUpperCase() }, 409);
  await verificar('Área excluída da consulta da outra oficina', b, 'GET', areaId, null, 404);
  await verificar('Área protegida de edição por outra oficina com corpo válido', b, 'PUT', areaId, { descricao, versao: 0 }, 404);
  await verificar('Área protegida de remoção por outra oficina', b, 'DELETE', areaId, null, 404);
  await verificar('Edição inválida da área', a, 'PUT', areaId, { descricao: ' ', versao: 0 }, 422);
  const outroTitulo = stamp + ' Outra classificação';
  await verificar('Subárea sem descrição', a, 'POST', '/areas', { descricao: outroTitulo, subareas: [{ descricao: ' ' }] }, 422);
  await verificar('Subárea acima do limite', a, 'POST', '/areas', { descricao: outroTitulo, subareas: [{ descricao: 's'.repeat(201) }] }, 422);
  await verificar('Subárea duplicada com espaços e maiúsculas', a, 'POST', '/areas',
    { descricao: outroTitulo, subareas: [{ descricao: subdesc }, { descricao: '  ' + subdesc.toUpperCase() + ' ' }] }, 409);
  await verificar('Transação de área e subáreas revertida', a, 'GET',
    '/areas/pagina?busca=' + encodeURIComponent(outroTitulo), null, 200, d => assert.equal(d.total, 0));
  const areaB = await verificar('Área e subárea independentes na segunda oficina', b, 'POST', '/areas',
    { descricao, subareas: [{ descricao: subdesc }] }, 200);
  assert.ok(areaB, 'Área da segunda oficina');
  await verificar('Área recusa subárea pertencente a outra oficina', a, 'PUT', areaId,
    { descricao, versao: 0, subareas: [{ id: areaB.subareas[0].id, descricao: subdesc }] }, 404);
  await verificar('Falha da subárea preservou versão do pai', a, 'GET', areaId, null, 200, d => assert.equal(d.versao, 0));

  const servicoBase = { descricao: ' ' + stamp + ' Revisão de tração ', areaId: area.id, subareaId: sub.id,
    unidade: ' Hr ', tempo: 1.25, preco: 100, custoFixo: 20 };
  const servico = await verificar('Serviço normaliza descrição e unidade e aceita opcionais', a, 'POST', '/servicos', servicoBase, 200,
    d => { assert.equal(d.descricao, servicoBase.descricao.trim()); assert.equal(d.unidade, 'Hr'); });
  assert.ok(servico, 'Serviço de referência');
  const servicoId = '/servicos/' + servico.id;
  await verificar('Serviço sem unidade', a, 'POST', '/servicos', { ...servicoBase, unidade: '' }, 422);
  await verificar('Serviço com código acima do limite', a, 'POST', '/servicos', { ...servicoBase, codigoTempario: 's'.repeat(51) }, 422);
  await verificar('Serviço com comissão acima do limite', a, 'POST', '/servicos', { ...servicoBase, comissao: 101 }, 422);
  await verificar('Serviço com duração inválida', a, 'POST', '/servicos', { ...servicoBase, tempo: -1 }, 422);
  await verificar('Serviço com preço negativo', a, 'POST', '/servicos', { ...servicoBase, preco: -1 }, 422);
  await verificar('Serviço repetido com maiúsculas', a, 'POST', '/servicos', { ...servicoBase, descricao: servicoBase.descricao.toUpperCase() }, [400, 409]);
  await verificar('Serviço recusa área de outra oficina', a, 'POST', '/servicos', { ...servicoBase, areaId: areaB.id }, 404);
  await verificar('Serviço recusa subárea de outra oficina', a, 'POST', '/servicos', { ...servicoBase, subareaId: areaB.subareas[0].id }, 422);
  await verificar('Segunda oficina não altera serviço da primeira', b, 'PUT', servicoId, { ...servicoBase, versao: servico.versao }, 404);
  await verificar('Segunda oficina não exclui serviço da primeira', b, 'DELETE', servicoId, null, 404);
  await verificar('Edição do serviço recusa campos inválidos', a, 'PUT', servicoId, { ...servicoBase, versao: servico.versao, tempo: 0 }, 422);

  const areaEditada = await verificar('Remoção lógica de subárea mantém o vínculo histórico', a, 'PUT', areaId,
    { descricao, versao: 0, subareas: [] }, 200, d => assert.equal(d.subareas[0].ativo, false));
  assert.ok(areaEditada, 'Área editada');
  await verificar('Serviço histórico conserva a subárea inativada', a, 'GET', servicoId, null, 200, d => assert.equal(d.subareaId, sub.id));
  await verificar('Novo serviço recusa subárea inativa', a, 'POST', '/servicos',
    { ...servicoBase, descricao: stamp + ' Revisão nova' }, 422);
  await verificar('Subárea reativada pela atualização da área', a, 'PUT', areaId,
    { descricao, versao: areaEditada.versao, subareas: [{ id: sub.id, descricao: subdesc, ativo: true }] }, 200,
    d => assert.equal(d.subareas[0].ativo, true));

  const marcas = await verificar('Montadora inicial da oficina', a, 'GET', '/marcas', null, 200);
  const marca = marcas?.find(item => item.nome === 'Montadora Cadastros QA');
  assert.ok(marca, 'Montadora de teste');
  const modelos = await verificar('Modelos da montadora', a, 'GET', '/modelos?marcaId=' + marca.id, null, 200);
  const modelo = modelos?.find(item => item.nome === 'Modelo Cadastros QA');
  assert.ok(modelo, 'Modelo de teste');
  const aplicacoes = servicoId + '/aplicacoes';
  await verificar('Aplicações vazias em serviço recém-criado', a, 'GET', aplicacoes, null, 200, d => assert.equal(d.length, 0));
  await verificar('Aplicação exige marca, modelo e tempo', a, 'POST', aplicacoes, { tempo: 1 }, 422);
  await verificar('Aplicação recusa precisão acima de dois decimais', a, 'POST', aplicacoes,
    { marcaId: marca.id, modeloId: modelo.id, tempo: 1.555 }, 422);
  await verificar('Aplicação aceita duas casas decimais', a, 'POST', aplicacoes, { marcaId: marca.id, modeloId: modelo.id, tempo: 1.25 }, 200);
  const lista = await verificar('Aplicação gravada para o modelo selecionado', a, 'GET', aplicacoes, null, 200,
    d => assert.equal(d[0].tempo, 1.25));
  if (lista?.length) {
    const appId = aplicacoes + '/' + lista[0].id;
    await verificar('Aplicação recusa duração negativa na edição', a, 'PUT', appId, { versao: 0, tempo: -1 }, 422);
    await verificar('Aplicação indisponível para leitura pela outra oficina', b, 'GET', aplicacoes, null, 404);
    await verificar('Aplicação indisponível para editar pela outra oficina', b, 'PUT', appId, { versao: 0, tempo: 1 }, 404);
    await verificar('Aplicação indisponível para remover pela outra oficina', b, 'DELETE', appId, null, 404);
  }
  const inativo = await verificar('Serviço foi desativado sem apagar aplicação', a, 'PUT', servicoId,
    { ...servicoBase, ativo: false, versao: servico.versao }, 200, d => assert.equal(d.ativo, false));
  await verificar('Serviço inativo recusa aplicação nova', a, 'POST', aplicacoes, { marcaId: marca.id, modeloId: modelo.id, tempo: 1 }, 422);
  if (inativo) {
    await verificar('Serviço foi reativado com vínculos preservados', a, 'PUT', servicoId,
      { ...servicoBase, ativo: true, versao: inativo.versao }, 200, d => assert.equal(d.ativo, true));
  }

  const acBody = { descricao: stamp + ' Chave de rodas', ativo: true, checklist: true };
  const ac = await verificar('Acessório criado com observação opcional', a, 'POST', '/acessorios', acBody, 200);
  assert.ok(ac, 'Acessório de referência');
  await verificar('Acessório recusa descrição com 201 caracteres', a, 'POST', '/acessorios', { descricao: 'x'.repeat(201) }, 422);
  await verificar('Acessório recusa comentário com 501 caracteres', a, 'POST', '/acessorios',
    { ...acBody, descricao: stamp + ' comentado', comentario: 'x'.repeat(501) }, 422);
  const acId = '/acessorios/' + ac.id;
  await verificar('Acessório recusa descrição vazia na edição', a, 'PUT', acId, { versao: ac.versao, descricao: '' }, 422);
  await verificar('Acessório inativo fica fora da conferência', a, 'PUT', acId, { ...acBody, ativo: false, versao: ac.versao }, 200,
    d => assert.equal(d.ativo, false));
  await verificar('Acessório inativo ainda é consultado na pesquisa de inativos', a, 'GET',
    '/acessorios/pagina?ativo=false&checklist=true&busca=' + stamp, null, 200, d => assert.equal(d.total, 1));
  await verificar('Acessório inativo ausente no checklist do veículo', a, 'GET', '/acessorios/checklist', null, 200,
    d => assert.ok(d.every(item => item.id !== ac.id)));

  async function verificarConcorrencia(nome, rota, dados, erro) {
    const antes = checks.length;
    await Promise.all([1, 2].map(tentativa => verificar(nome + ' ' + tentativa, a, 'POST', rota, dados, [200, ...erro])));
    const respostas = checks.slice(antes);
    const ok = respostas.length === 2 && respostas.every(r => r.ok) && respostas.filter(r => r.status === 200).length === 1;
    checks.push({ nome: nome + ': apenas uma gravação', ok });
  }

  await verificarConcorrencia('Área simultânea', '/areas', { descricao: stamp + ' Área concorrente' }, [409]);
  await verificarConcorrencia('Serviço simultâneo', '/servicos',
    { ...servicoBase, descricao: stamp + ' Serviço concorrente', codigoTempario: stamp + '-SIM' }, [400, 409]);
  await verificarConcorrencia('Acessório simultâneo', '/acessorios', { descricao: stamp + ' Acessório concorrente' }, [409]);

  if (lista?.length) {
    await verificar('Aplicação removida para teste concorrente', a, 'DELETE', aplicacoes + '/' + lista[0].id, null, 200);
    await verificarConcorrencia('Aplicação simultânea', aplicacoes, { marcaId: marca.id, modeloId: modelo.id, tempo: 1 }, [409]);
  }

  const alvo = await verificar('Versão de área com subáreas para atualização', a, 'GET', areaId, null, 200);
  const antes = checks.length;
  const atualizacao = { descricao, versao: alvo?.versao, subareas: alvo?.subareas };
  await Promise.all([1, 2].map(tentativa => verificar('Subárea concorrente ' + tentativa, a, 'PUT', areaId, atualizacao, [200, 409])));
  checks.push({ nome: 'Subárea concorrente: apenas uma versão gravada',
    ok: checks.slice(antes).filter(r => r.ok && r.status === 200).length === 1 });

  const recentes = await verificar('Classificação preservada após concorrência', a, 'GET', areaId, null, 200,
    d => assert.equal(d.subareas[0].id, sub.id));
  const desligada = await verificar('Inativa área preservando serviço existente', a, 'PUT', areaId,
    { descricao, ativo: false, versao: recentes?.versao }, 200, d => assert.equal(d.ativo, false));
  await verificar('Serviço existente permanece consultável com área inativa', a, 'GET', servicoId, null, 200,
    d => assert.equal(d.areaId, area.id));
  await verificar('Reativa área para novos serviços', a, 'PUT', areaId,
    { descricao, ativo: true, versao: desligada?.versao }, 200, d => assert.equal(d.ativo, true));

  for (const [operacao, valor, preco] of [
    ['SUBSTITUIR_VALOR', 70, 70], ['SOMAR_VALOR', 10, 80], ['SOMAR_PERCENTUAL', 25, 100],
  ]) {
    await verificar('Preço em lote ' + operacao, a, 'POST', '/servicos/precos-lote',
      { operacao, valor, areaId: area.id, empresasIds: [1] }, 200, d => assert.equal(d.alterados, 2));
    await verificar('Preço persistido após ' + operacao, a, 'GET', servicoId, null, 200, d => assert.equal(d.preco, preco));
  }

  for (const rota of ['/areas/pagina', '/servicos/pagina', aplicacoes, '/acessorios/pagina']) {
    await verificar('Leitura requer autenticação ' + rota, null, 'GET', rota, null, [401, 403]);
  }
} finally {
  console.log(JSON.stringify({ registros: checks.length, aprovados: checks.filter(c => c.ok).length, verificacoes: checks }, null, 2));
  if (checks.some(c => !c.ok)) process.exitCode = 1;
}
