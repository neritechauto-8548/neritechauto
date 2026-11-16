// Capturas exclusivamente visuais: abre formulários existentes e fecha sem salvar.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function capturar() {
  const referencias = path.resolve('../qa-referencias/visual/inventario.csv');
  // Os caminhos das referências vêm do inventário preservado, sem copiar imagens originais.
  const inventario = fs.readFileSync(referencias, 'utf8').split(/\r?\n/);
  const pastaSaida = path.resolve('../qa-referencias/visual/evidencias/os/retomada');
  const estados = [
    { referencia: '01.5 order de serviço.png', captura: '01.5-cliente-veiculo.png' },
    { referencia: '01.6 - Ordem de serviços.png', captura: '01.6-editar-cliente.png', botao: 'Editar cliente' },
    { referencia: '01.7 - Ordem de serviços.png', captura: '01.7-editar-veiculo.png', botao: 'Editar veículo' },
  ];
  const navegador = await chromium.launch({ headless: true });
  try {
    const contexto = await navegador.newContext({ storageState: 'playwright/.auth/session.json' });
    const pagina = await contexto.newPage();
    for (const estado of estados) {
      const linha = inventario.find(item => item.includes(`","${estado.referencia}",`));
      if (!linha) throw new Error(`Referência ausente no inventário: ${estado.referencia}`);
      const original = linha.match(/^"([^"]+)"/)[1];
      const dadosImagem = fs.readFileSync(original);
      await pagina.setViewportSize({ width: dadosImagem.readUInt32BE(16), height: dadosImagem.readUInt32BE(20) });
      await pagina.goto('http://127.0.0.1:4200/os/visualizar-os/20');
      await pagina.locator('.dados-vinculados-os').waitFor({ timeout: 60000 });
      await pagina.waitForTimeout(2200);
      if (estado.botao) {
        await pagina.getByRole('button', { name: estado.botao, exact: false }).click();
        await pagina.locator('.nt-os-edicao-painel').waitFor();
        await pagina.waitForTimeout(2000);
      }
      await pagina.screenshot({ path: path.join(pastaSaida, estado.captura) });
      console.log(`Captura visual: ${estado.captura}`);
      if (estado.botao) await pagina.keyboard.press('Escape');
    }
  } finally {
    await navegador.close();
  }
}
capturar().catch(erro => { console.error(erro.message); process.exitCode = 1; });
