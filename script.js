// Selecionando elementos do DOM
const climaContainer = document.getElementById('clima-conteudo');
const cepContainer = document.getElementById('cep-conteudo');
const cambioContainer = document.getElementById('cambio-conteudo');
const feriadoContainer = document.getElementById('feriado-conteudo');
const previsaoContainer = document.getElementById('previsao-conteudo');
const taxasContainer = document.getElementById('taxas-conteudo');

const btnAtualizar = document.getElementById('btn-atualizar');
const btnBuscarCep = document.getElementById('btn-buscar-cep');
const btnTema = document.getElementById('btn-tema');
const inputCep = document.getElementById('input-cep');

// Coordenadas de Goiânia-GO, usadas pelo clima e pela previsão (pode ser alterado)
const LAT = -16.6869;
const LON = -49.2648;

// O tema fica na tag <html> para poder ser aplicado antes da página aparecer
const raiz = document.documentElement;

// ==========================================
// 0. FUNÇÕES AUXILIARES
// ==========================================

// Protege o HTML: transforma qualquer texto vindo de API em texto "seguro".
// Sem isso, um dado malicioso (ex.: <script>) seria interpretado como código.
function escapar(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

// Faz a requisição e já valida o status HTTP, para não repetir em cada função
async function buscarJson(url, mensagemErro) {
    const resposta = await fetch(url);
    if (!resposta.ok) {
        throw new Error(mensagemErro);
    }
    return resposta.json();
}

function formatarReal(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ==========================================
// 1. CONTROLE DE TEMA (DARK MODE + LOCALSTORAGE)
// ==========================================
function atualizarTextoBotaoTema() {
    const isDark = raiz.classList.contains('dark-mode');
    btnTema.textContent = isDark ? '☀️ Modo Claro' : '🌙 Modo Escuro';
}

function alternarTema() {
    raiz.classList.toggle('dark-mode');
    const isDark = raiz.classList.contains('dark-mode');

    atualizarTextoBotaoTema();
    try {
        localStorage.setItem('temaPreferido', isDark ? 'escuro' : 'claro');
    } catch (e) { /* sem localStorage: a escolha só vale nesta visita */ }
}

// ==========================================
// 2. CLIMA + GRÁFICO DE UMIDADE (Open-Meteo)
// ==========================================

// Monta um gráfico SVG com duas linhas: temperatura (eixo esquerdo)
// e umidade do ar (eixo direito, de 0 a 100%).
function criarGrafico(horas, temps, umids) {
    const largura = 320, altura = 170;
    const margemEsq = 34, margemDir = 34, margemTopo = 12, margemBase = 26;
    const areaW = largura - margemEsq - margemDir;
    const areaH = altura - margemTopo - margemBase;
    const n = temps.length;

    // Escala da temperatura: do menor ao maior valor, com uma folga de 1 grau
    const tMin = Math.floor(Math.min(...temps)) - 1;
    const tMax = Math.ceil(Math.max(...temps)) + 1;

    // Funções que convertem um valor em posição na tela
    const x = (i) => margemEsq + (i / (n - 1)) * areaW;
    const yTemp = (v) => margemTopo + areaH - ((v - tMin) / (tMax - tMin)) * areaH;
    const yUmid = (v) => margemTopo + areaH - (v / 100) * areaH;

    const pontos = (valores, converter) =>
        valores.map((v, i) => `${x(i).toFixed(1)},${converter(v).toFixed(1)}`).join(' ');

    // Linhas de grade horizontais, com os números dos dois eixos
    let grade = '';
    for (let k = 0; k <= 4; k++) {
        const y = margemTopo + (areaH * k) / 4;
        const valorTemp = Math.round(tMax - ((tMax - tMin) * k) / 4);
        const valorUmid = 100 - 25 * k;
        grade += `
            <line class="g-grade" x1="${margemEsq}" y1="${y}" x2="${largura - margemDir}" y2="${y}"/>
            <text class="g-eixo g-eixo-temp" x="${margemEsq - 5}" y="${y + 3}" text-anchor="end">${valorTemp}°</text>
            <text class="g-eixo g-eixo-umid" x="${largura - margemDir + 5}" y="${y + 3}">${valorUmid}%</text>
        `;
    }

    // Horários no eixo de baixo, de 6 em 6 horas ("2026-12-20T23:00" -> "23h")
    let rotulos = '';
    for (let i = 0; i < n; i += 6) {
        rotulos += `<text class="g-eixo" x="${x(i)}" y="${altura - 8}" text-anchor="middle">${horas[i].slice(11, 13)}h</text>`;
    }

    return `
        <svg class="grafico" viewBox="0 0 ${largura} ${altura}" role="img"
             aria-label="Gráfico da temperatura e da umidade do ar nas próximas 24 horas">
            ${grade}
            ${rotulos}
            <polyline class="g-linha g-linha-umid" points="${pontos(umids, yUmid)}"/>
            <polyline class="g-linha g-linha-temp" points="${pontos(temps, yTemp)}"/>
        </svg>
    `;
}

async function carregarClima() {
    climaContainer.innerHTML = '<p class="loading">Buscando dados meteorológicos...</p>';

    // Pede o clima atual + temperatura e umidade hora a hora (2 dias, para sempre ter 24h pela frente)
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
        + '&current_weather=true&hourly=temperature_2m,relative_humidity_2m'
        + '&timezone=America%2FSao_Paulo&forecast_days=2';

    try {
        const dados = await buscarJson(url, 'Erro ao conectar com o servidor de clima.');
        const clima = dados.current_weather;
        const hora = dados.hourly;

        // Descobre em qual posição da lista está a hora atual ("2026-12-20T23:30" -> "2026-12-20T23:00")
        const horaAtual = clima.time.slice(0, 13) + ':00';
        let inicio = hora.time.indexOf(horaAtual);
        if (inicio === -1) inicio = 0;

        // Pega as próximas 24 horas a partir de agora
        const fatia = (lista) => lista.slice(inicio, inicio + 24);
        const horas = fatia(hora.time);
        const temps = fatia(hora.temperature_2m);
        const umids = fatia(hora.relative_humidity_2m);

        climaContainer.innerHTML = `
            <p><strong>Temperatura:</strong> ${escapar(clima.temperature)}°C</p>
            <p><strong>Umidade do ar:</strong> ${escapar(umids[0])}%</p>
            <p><strong>Velocidade do Vento:</strong> ${escapar(clima.windspeed)} km/h</p>

            <p class="subtitulo">Próximas 24 horas</p>
            ${criarGrafico(horas, temps, umids)}
            <div class="legenda">
                <span><i class="ponto ponto-temp"></i> Temperatura (°C)</span>
                <span><i class="ponto ponto-umid"></i> Umidade (%)</span>
            </div>

            <p><small>Atualizado em: ${new Date().toLocaleTimeString('pt-BR')}</small></p>
        `;
    } catch (erro) {
        climaContainer.innerHTML = `<p class="erro">Falha: ${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 3. CEP (BrasilAPI)
// ==========================================
async function buscarCep() {
    const cep = inputCep.value.trim();

    // Só aceita exatamente 8 dígitos (o isNaN antigo deixava passar coisas como "1e234567")
    if (!/^\d{8}$/.test(cep)) {
        cepContainer.innerHTML = '<p class="erro">Digite um CEP válido com 8 números.</p>';
        return;
    }

    cepContainer.innerHTML = '<p class="loading">Consultando CEP...</p>';

    try {
        const dados = await buscarJson(`https://brasilapi.com.br/api/cep/v1/${cep}`, 'CEP não encontrado.');

        cepContainer.innerHTML = `
            <p><strong>Rua:</strong> ${escapar(dados.street) || 'Não informada'}</p>
            <p><strong>Bairro:</strong> ${escapar(dados.neighborhood) || 'Não informado'}</p>
            <p><strong>Cidade/UF:</strong> ${escapar(dados.city)} - ${escapar(dados.state)}</p>
        `;
    } catch (erro) {
        cepContainer.innerHTML = `<p class="erro">${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 4. CÂMBIO E BITCOIN (AwesomeAPI)
// ==========================================
async function carregarCambio() {
    cambioContainer.innerHTML = '<p class="loading">Carregando cotações...</p>';
    const url = 'https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL';

    try {
        const dados = await buscarJson(url, 'Erro ao consultar as cotações.');

        // chave da resposta -> nome que aparece na tela
        const moedas = [
            { chave: 'USDBRL', nome: '💵 Dólar' },
            { chave: 'EURBRL', nome: '💶 Euro' },
            { chave: 'BTCBRL', nome: '₿ Bitcoin' }
        ];

        const linhas = moedas.map(({ chave, nome }) => {
            const cotacao = dados[chave];
            const variacao = Number(cotacao.pctChange);
            const classe = variacao >= 0 ? 'alta' : 'baixa';
            const seta = variacao >= 0 ? '▲' : '▼';

            return `
                <div class="linha-moeda">
                    <span>${nome}</span>
                    <span>
                        <strong>${formatarReal(cotacao.bid)}</strong>
                        <small class="${classe}">${seta} ${variacao.toFixed(2)}%</small>
                    </span>
                </div>
            `;
        }).join('');

        cambioContainer.innerHTML = linhas +
            `<p><small>Atualizado em: ${new Date().toLocaleTimeString('pt-BR')}</small></p>`;
    } catch (erro) {
        cambioContainer.innerHTML = `<p class="erro">Falha: ${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 5. PRÓXIMO FERIADO (BrasilAPI)
// ==========================================
// Devolve a data de hoje no formato AAAA-MM-DD (hora local, não UTC)
function dataDeHoje() {
    const agora = new Date();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');
    return `${agora.getFullYear()}-${mes}-${dia}`;
}

async function carregarFeriado() {
    feriadoContainer.innerHTML = '<p class="loading">Procurando o próximo feriado...</p>';

    const hoje = dataDeHoje();
    const anoAtual = new Date().getFullYear();

    try {
        // Tenta o ano atual; se já passaram todos os feriados, tenta o ano seguinte
        let proximo = null;
        for (const ano of [anoAtual, anoAtual + 1]) {
            const lista = await buscarJson(
                `https://brasilapi.com.br/api/feriados/v1/${ano}`,
                'Erro ao consultar os feriados.'
            );
            // As datas estão em AAAA-MM-DD, então comparar como texto funciona
            proximo = lista.find(feriado => feriado.date >= hoje);
            if (proximo) break;
        }

        if (!proximo) {
            throw new Error('Nenhum feriado encontrado.');
        }

        // Calcula quantos dias faltam (usando meia-noite local para evitar erro de fuso)
        const dataFeriado = new Date(`${proximo.date}T00:00:00`);
        const dataHoje = new Date(`${hoje}T00:00:00`);
        const diasFaltando = Math.round((dataFeriado - dataHoje) / 86400000);

        const dataFormatada = dataFeriado.toLocaleDateString('pt-BR', {
            weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
        });

        const textoDias = diasFaltando === 0 ? 'É hoje! 🎊'
            : diasFaltando === 1 ? 'Falta 1 dia'
            : `Faltam ${diasFaltando} dias`;

        feriadoContainer.innerHTML = `
            <p class="destaque">${escapar(proximo.name)}</p>
            <p>${escapar(dataFormatada)}</p>
            <p><strong>${textoDias}</strong></p>
        `;
    } catch (erro) {
        feriadoContainer.innerHTML = `<p class="erro">Falha: ${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 6. PREVISÃO DE 7 DIAS + GRÁFICO (Open-Meteo)
// ==========================================

// Gráfico SVG: linhas de temperatura máxima e mínima (eixo esquerdo)
// e barras com a chance de chuva (eixo direito, de 0 a 100%).
function criarGraficoPrevisao(rotulos, maximas, minimas, chuvas) {
    const largura = 320, altura = 180;
    const margemEsq = 34, margemDir = 34, margemTopo = 12, margemBase = 26;
    const areaW = largura - margemEsq - margemDir;
    const areaH = altura - margemTopo - margemBase;
    const n = maximas.length;

    // Escala da temperatura: da menor mínima à maior máxima, com folga de 1 grau
    const tMin = Math.floor(Math.min(...minimas)) - 1;
    const tMax = Math.ceil(Math.max(...maximas)) + 1;

    // Cada dia ocupa uma "faixa" da mesma largura; o ponto fica no centro dela
    const faixa = areaW / n;
    const x = (i) => margemEsq + faixa * (i + 0.5);
    const yTemp = (v) => margemTopo + areaH - ((v - tMin) / (tMax - tMin)) * areaH;
    const yChuva = (v) => margemTopo + areaH - (v / 100) * areaH;

    const pontos = (valores) =>
        valores.map((v, i) => `${x(i).toFixed(1)},${yTemp(v).toFixed(1)}`).join(' ');

    // Linhas de grade com os números dos dois eixos
    let grade = '';
    for (let k = 0; k <= 4; k++) {
        const y = margemTopo + (areaH * k) / 4;
        const valorTemp = Math.round(tMax - ((tMax - tMin) * k) / 4);
        const valorChuva = 100 - 25 * k;
        grade += `
            <line class="g-grade" x1="${margemEsq}" y1="${y}" x2="${largura - margemDir}" y2="${y}"/>
            <text class="g-eixo g-eixo-temp" x="${margemEsq - 5}" y="${y + 3}" text-anchor="end">${valorTemp}°</text>
            <text class="g-eixo g-eixo-umid" x="${largura - margemDir + 5}" y="${y + 3}">${valorChuva}%</text>
        `;
    }

    // Barras de chuva (desenhadas primeiro, para ficarem atrás das linhas) e nomes dos dias
    let barras = '';
    let nomes = '';
    for (let i = 0; i < n; i++) {
        const topo = yChuva(chuvas[i]);
        const larguraBarra = faixa * 0.55;
        barras += `<rect class="g-barra" x="${(x(i) - larguraBarra / 2).toFixed(1)}" y="${topo.toFixed(1)}"
                         width="${larguraBarra.toFixed(1)}" height="${(margemTopo + areaH - topo).toFixed(1)}" rx="3"/>`;
        nomes += `<text class="g-eixo" x="${x(i).toFixed(1)}" y="${altura - 8}" text-anchor="middle">${escapar(rotulos[i])}</text>`;
    }

    return `
        <svg class="grafico" viewBox="0 0 ${largura} ${altura}" role="img"
             aria-label="Gráfico das temperaturas máxima e mínima e da chance de chuva nos próximos 7 dias">
            ${grade}
            ${barras}
            ${nomes}
            <polyline class="g-linha g-linha-min" points="${pontos(minimas)}"/>
            <polyline class="g-linha g-linha-temp" points="${pontos(maximas)}"/>
        </svg>
    `;
}

async function carregarPrevisao() {
    previsaoContainer.innerHTML = '<p class="loading">Carregando previsão...</p>';

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
        + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max'
        + '&timezone=America%2FSao_Paulo&forecast_days=7';

    try {
        const dados = await buscarJson(url, 'Erro ao consultar a previsão.');
        const dia = dados.daily;

        // Cada lista (datas, máximas, mínimas, chuva) tem uma posição por dia
        const maximas = dia.temperature_2m_max;
        const minimas = dia.temperature_2m_min;
        const chuvas = dia.precipitation_probability_max.map(v => v ?? 0);

        // Nome curto para o gráfico ("seg", "ter"...) e nome com data para a lista
        const nomeCurto = (data, i) => i === 0
            ? 'Hoje'
            : new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');

        const rotulos = dia.time.map(nomeCurto);

        const linhas = dia.time.map((data, i) => {
            const nomeDia = i === 0
                ? 'Hoje'
                : new Date(`${data}T00:00:00`).toLocaleDateString('pt-BR', {
                    weekday: 'short', day: '2-digit', month: '2-digit'
                });

            return `
                <div class="linha-previsao">
                    <span>${escapar(nomeDia)}</span>
                    <span><strong>${Math.round(maximas[i])}°</strong> <small>${Math.round(minimas[i])}°</small></span>
                    <span class="chuva">💧 ${chuvas[i]}%</span>
                </div>
            `;
        }).join('');

        previsaoContainer.innerHTML = `
            ${criarGraficoPrevisao(rotulos, maximas, minimas, chuvas)}
            <div class="legenda">
                <span><i class="ponto ponto-temp"></i> Máxima</span>
                <span><i class="traco"></i> Mínima</span>
                <span><i class="ponto ponto-umid"></i> Chance de chuva</span>
            </div>
            ${linhas}
        `;
    } catch (erro) {
        previsaoContainer.innerHTML = `<p class="erro">Falha: ${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 7. TAXAS: SELIC, CDI E IPCA (BrasilAPI)
// ==========================================
async function carregarTaxas() {
    taxasContainer.innerHTML = '<p class="loading">Carregando taxas...</p>';

    try {
        // A resposta é uma lista de objetos, por exemplo: [{ nome: 'Selic', valor: 14.9 }, ...]
        const lista = await buscarJson('https://brasilapi.com.br/api/taxas/v1', 'Erro ao consultar as taxas.');

        if (!Array.isArray(lista) || lista.length === 0) {
            throw new Error('Nenhuma taxa disponível no momento.');
        }

        const linhas = lista.map(taxa => {
            const valor = Number(taxa.valor).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

            return `
                <div class="linha-moeda">
                    <span>${escapar(taxa.nome)}</span>
                    <strong class="taxa-valor">${valor}%</strong>
                </div>
            `;
        }).join('');

        taxasContainer.innerHTML = linhas +
            '<p><small>Fonte: BrasilAPI (dados do Banco Central)</small></p>';
    } catch (erro) {
        taxasContainer.innerHTML = `<p class="erro">Falha: ${escapar(erro.message)}</p>`;
    }
}

// ==========================================
// 8. EVENTOS E INICIALIZAÇÃO
// ==========================================
function atualizarTudo() {
    carregarClima();
    carregarCambio();
    carregarFeriado();
    carregarPrevisao();
    carregarTaxas();
}

btnTema.addEventListener('click', alternarTema);
btnAtualizar.addEventListener('click', atualizarTudo);
btnBuscarCep.addEventListener('click', buscarCep);

// Permite buscar o CEP apertando Enter
inputCep.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') buscarCep();
});

// Inicialização
atualizarTextoBotaoTema(); // o tema em si já foi aplicado pelo script do <head>
atualizarTudo();

// Libera as transições só depois do primeiro desenho da página,
// assim o tema salvo aparece direto, sem animação de "piscar".
requestAnimationFrame(() => {
    requestAnimationFrame(() => raiz.classList.remove('sem-transicao'));
});
