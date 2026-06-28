const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');

const app = express();
app.use(cors());

let cacheConcursos = [];
let lastFetch = null;

const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

// ============================================================
// EXTRAÇÃO DE UF (Melhorada para ler por extenso)
// ============================================================
const mapEstados = {
    'acre': 'AC', 'alagoas': 'AL', 'amapa': 'AP', 'amazonas': 'AM', 'bahia': 'BA',
    'ceara': 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES', 'goias': 'GO',
    'maranhao': 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
    'para': 'PA', 'paraiba': 'PB', 'parana': 'PR', 'pernambuco': 'PE', 'piaui': 'PI',
    'rio de janeiro': 'RJ', 'rio grande do norte': 'RN', 'rio grande do sul': 'RS',
    'rondonia': 'RO', 'roraima': 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP',
    'sergipe': 'SE', 'tocantins': 'TO'
};

function extractUF(texto) {
    if (!texto) return null;
    const txt = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    // Busca por extenso
    for (const [nome, sigla] of Object.entries(mapEstados)) {
        if (txt.includes(nome)) return sigla;
    }
    
    // Busca sigla
    const match = texto.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
    return match ? match[1] : null;
}

// ============================================================
// MAPEAMENTO DE SITUAÇÃO
// ============================================================
function mapSituacao(texto) {
    const t = texto.toLowerCase();
    if (t.includes('inscrições abertas') || t.includes('inscricoes abertas') || t.includes('inscrições prorrogadas')) return 'Inscrições abertas';
    if (t.includes('edital publicado') || t.includes('edital em breve') || t.includes('edital autorizado') || t.includes('previsto')) return 'Edital em breve';
    if (t.includes('inscrições encerradas') || t.includes('encerrado')) return 'Inscrições encerradas';
    return 'Sem previsão';
}

// ============================================================
// CATEGORIZAÇÃO DE ÁREA (MULTI-ÁREAS)
// ============================================================
function categorizarArea(texto) {
    const txt = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const areas = new Set();

    if (txt.includes('assistente social') || txt.includes('servico social') || txt.includes('assistencia social') || txt.includes('cress')) areas.add('Serviço Social');
    if (txt.includes('psicolog') || txt.includes('psiquiatr')) areas.add('Psicologia');
    if (txt.includes('nutricao') || txt.includes('nutricionista')) areas.add('Saúde');
    if (txt.includes('odontolog') || txt.includes('odonto') || txt.includes('dentista') || txt.includes('cirurgiao-dentista')) areas.add('Saúde');
    if (txt.includes('farmacia') || txt.includes('farmaceutic')) areas.add('Saúde');
    if (txt.includes('fisioterap') || txt.includes('terapia ocupacional') || txt.includes('fonoaudiolog')) areas.add('Saúde');
    if (txt.includes('medic') || txt.includes('medicina') || txt.includes('enferm') || txt.includes('saude') || txt.includes('hospital') || txt.includes('sesau') || txt.includes('sms ') || txt.includes('veterinari') || txt.includes('biomedic')) areas.add('Saúde');
    
    if (txt.includes('policia') || txt.includes('policial') || txt.includes('guarda') || txt.includes('gcm') || txt.includes('delegado') || txt.includes('bombeiro') || txt.includes('penal') || txt.includes('pm ') || txt.includes('pm-') || txt.includes('detran') || txt.includes('perito') || txt.includes('papiloscopista') || txt.includes('cbm')) areas.add('Segurança Pública');
    
    if (txt.includes('professor') || txt.includes('educacao') || txt.includes('escola') || txt.includes('universidade') || txt.includes('ensino') || txt.includes('pedagog') || txt.includes('docente') || txt.includes('pnd ') || txt.includes('magisterio')) areas.add('Educação');
    
    if (txt.includes('tribunal') || txt.includes('juiz') || txt.includes('promotor') || txt.includes('defensoria') || txt.includes('procurador') || txt.includes('advogado') || txt.includes('judiciario') || txt.includes('tce ') || txt.includes('tce-') || txt.includes('tj ') || txt.includes('tj-') || txt.includes('trt') || txt.includes('tse') || txt.includes('stf') || txt.includes('stj') || txt.includes('ministerio publico') || txt.includes('alece') || txt.includes('camara') || txt.includes('assembleia legislativa') || txt.includes('direito')) areas.add('Direito e Legislativo');
    
    if (txt.includes('tecnologia da informacao') || txt.includes('informatica') || txt.includes('computacao') || txt.includes('desenvolvedor') || txt.includes('analista de sistemas') || txt.includes('programador') || txt.includes('software') || txt.includes('dados') || txt.includes('ti ')) areas.add('Tecnologia da Informação');
    
    if (txt.includes('engenharia') || txt.includes('engenheiro') || txt.includes('arquiteto') || txt.includes('arquitetura') || txt.includes('crea') || txt.includes('agronomo') || txt.includes('topografo')) areas.add('Engenharia');
    
    if (txt.includes('contador') || txt.includes('contabilidade') || txt.includes('contabeis') || txt.includes('auditor') || txt.includes('receita') || txt.includes('fiscal') || txt.includes('economia') || txt.includes('iss ') || txt.includes('sefaz')) areas.add('Contabilidade e Fiscal');
    
    if (txt.includes('banco') || txt.includes('bancario') || txt.includes('caixa economica') || txt.includes('bb ') || txt.includes('bndes') || txt.includes('bacen')) areas.add('Bancária');
    
    if (txt.includes('militar') || txt.includes('exercito') || txt.includes('marinha') || txt.includes('aeronautica') || txt.includes('eear') || txt.includes('ime ') || txt.includes('ita ') || txt.includes('epcar') || txt.includes('forcas armadas')) areas.add('Militar');
    
    if (txt.includes('administracao') || txt.includes('administrativo') || txt.includes('assistente') || txt.includes('auxiliar') || txt.includes('tecnico') || txt.includes('agente') || txt.includes('recepcionista') || txt.includes('secretari')) areas.add('Administração');
    
    if (txt.includes('motorista') || txt.includes('operador') || txt.includes('mecanico') || txt.includes('eletricista') || txt.includes('pedreiro') || txt.includes('servente') || txt.includes('gari') || txt.includes('operario')) areas.add('Nível Operacional');

    if (areas.size === 0) {
        areas.add('Geral');
    }

    return Array.from(areas);
}

// ============================================================
// PCI CONCURSOS - SCRAPER
// ============================================================
const pciUrls = [
    { url: 'https://www.pciconcursos.com.br/concursos/nacional/', situacaoBase: 'Inscrições abertas', regiao: 'Nacional' },
    { url: 'https://www.pciconcursos.com.br/concursos/sudeste/', situacaoBase: 'Inscrições abertas', regiao: 'Sudeste' },
    { url: 'https://www.pciconcursos.com.br/concursos/sul/', situacaoBase: 'Inscrições abertas', regiao: 'Sul' },
    { url: 'https://www.pciconcursos.com.br/concursos/nordeste/', situacaoBase: 'Inscrições abertas', regiao: 'Nordeste' },
    { url: 'https://www.pciconcursos.com.br/concursos/centrooeste/', situacaoBase: 'Inscrições abertas', regiao: 'Centro-Oeste' },
    { url: 'https://www.pciconcursos.com.br/concursos/norte/', situacaoBase: 'Inscrições abertas', regiao: 'Norte' },
    { url: 'https://www.pciconcursos.com.br/concursos/previstos/', situacaoBase: 'Edital em breve', regiao: 'Previstos' }
];

async function scrapePCIRegion(config) {
    const concursos = [];
    try {
        const { data } = await axios.get(config.url, { headers });
        const $ = cheerio.load(data);

        $('.ca').each((i, el) => {
            const nome = $(el).find('a').first().text().trim();
            const link = $(el).find('a').first().attr('href');
            const uf = extractUF(nome) || config.regiao;

            const cdText = $(el).find('.cd').clone().children().remove().end().text().trim();
            const vagasMatch = cdText.match(/(\d+(?:\.\d+)?)\s*vaga/i);
            const vagas = vagasMatch ? vagasMatch[1].replace('.', '') : 'CR';
            
            const salarioMatch = cdText.match(/R\$\s?[\d\.,]+/);
            const salario = salarioMatch ? salarioMatch[0] : 'Consultar';
            
            const spans = $(el).find('.cd span');
            let cargo = 'Diversos Cargos';
            let escolaridade = 'Todos os níveis';
            
            if (spans.length >= 1) {
                let cargoText = $(spans[0]).attr('title') || '';
                if (!cargoText) {
                    cargoText = $(spans[0]).clone().children().remove().end().text().trim();
                }
                if (cargoText) cargo = cargoText;
            }
            if (spans.length >= 2) {
                escolaridade = $(spans[1]).text().trim();
            }

            const inscricaoText = $(el).find('.ce').text().trim();
            let situacao = config.situacaoBase;
            if (inscricaoText && inscricaoText.toLowerCase().includes('encerrad')) {
                situacao = 'Inscrições encerradas';
            }

            // Extrair data da prova — só aceitar se tiver a palavra "prova" ou "aplicação" próximo
            let provaDate = 'Verificar no edital';
            const fullText = cdText + ' ' + inscricaoText;
            // Só extrai se a data vier precedida de palavra que indique dia de prova (não inscrição)
            const provaMatch = fullText.match(/(?:prova|aplica[çc][aã]o|concurso)\s*[:\-]?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i);
            if (provaMatch) {
                provaDate = provaMatch[1];
            }

            if (nome && link) {
                concursos.push({
                    id: `pci-${config.regiao.toLowerCase().replace(/[^a-z]/g,'')}-${i}`,
                    nome: nome,
                    orgao: nome,
                    area: categorizarArea(nome + ' ' + cargo),
                    cargo: cargo,
                    situacao: situacao,
                    vagas: vagas,
                    salario: salario,
                    inscricao: inscricaoText || (situacao === 'Edital em breve' ? 'Aguardando' : 'Aberto'),
                    prova: provaDate,
                    banca: '-',
                    local: uf,
                    escolaridade: escolaridade,
                    link: link,
                    descricao: `${nome}. Cargo(s): ${cargo}. Escolaridade: ${escolaridade}. Região: ${config.regiao}.`,
                    fonte: 'PCI Concursos'
                });
            }
        });
    } catch (error) {
        console.error(`Erro PCI (${config.regiao}):`, error.message);
    }
    return concursos;
}

async function scrapeAllPCI() {
    console.log('⏳ Raspando PCI Concursos (7 páginas)...');
    const results = await Promise.all(pciUrls.map(c => scrapePCIRegion(c)));
    const flat = results.flat();
    console.log(`✅ PCI Concursos: ${flat.length} editais`);
    return flat;
}

// ============================================================
// ESTRATÉGIA CONCURSOS - SCRAPER (REFORMULADO)
// ============================================================
async function scrapeEstrategiaIndex() {
    const links = [];
    try {
        const urls = [
            'https://www.estrategiaconcursos.com.br/blog/concursos-abertos/',
            'https://www.estrategiaconcursos.com.br/blog/concursos-previstos/'
        ];
        
        for (const pageUrl of urls) {
            const { data } = await axios.get(pageUrl, { headers });
            const $ = cheerio.load(data);
            
            $('a').each((i, el) => {
                const text = $(el).text().trim();
                const href = $(el).attr('href') || '';
                // Filtrar links que são concursos individuais do blog
                if (href.includes('/blog/concurso-') && text.length > 5 && text.length < 120 && !text.includes('Concursos 20')) {
                    // Evitar duplicatas
                    if (!links.find(l => l.href === href)) {
                        links.push({ text, href });
                    }
                }
            });
        }
    } catch (e) {
        console.error('Erro ao listar Estratégia:', e.message);
    }
    console.log(`📋 Estratégia: ${links.length} links de concursos encontrados, raspando detalhes...`);
    return links;
}

async function scrapeEstrategiaDetail(linkInfo) {
    try {
        const { data } = await axios.get(linkInfo.href, { headers, timeout: 8000 });
        const $ = cheerio.load(data);
        
        const bodyText = $('body').text();
        const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 3);
        
        // Extrair dados estruturados do "quadro resumo"
        let situacao = 'Sem previsão';
        let banca = '-';
        let vagas = 'Consultar';
        let salario = 'Consultar';
        let escolaridade = 'Consultar';
        let editalLink = linkInfo.href;
        let inscricao = '-';
        let provaDate = 'Verificar no edital';
        
        for (const line of lines) {
            if (/^Status:/i.test(line)) {
                situacao = mapSituacao(line);
                const dataMatch = line.match(/até\s+(\d{1,2}\/\d{1,2})/);
                if (dataMatch) inscricao = `Até ${dataMatch[1]}`;
            }
            if (/^Banca:/i.test(line)) {
                banca = line.replace(/^Banca:\s*/i, '').trim();
            }
            if (/^Vagas:/i.test(line)) {
                vagas = line.replace(/^Vagas:\s*/i, '').trim();
            }
            if (/^Salário\s*(inicial)?:/i.test(line)) {
                salario = line.replace(/^Salário\s*(inicial)?:\s*/i, '').trim();
            }
            if (/^Escolaridade:/i.test(line)) {
                escolaridade = line.replace(/^Escolaridade:\s*/i, '').trim();
            }
            if (/^Inscrições:/i.test(line)) {
                inscricao = line.replace(/^Inscrições:\s*/i, '').trim();
            }
            if (/^Data da prova:/i.test(line)) {
                provaDate = line.replace(/^Data da prova:\s*/i, '').trim();
            } else if (provaDate === 'Verificar no edital') {
                // Só extrai se tiver o contexto explícito de prova, não inscrição
                const pMatch = line.match(/(?:prova|aplica[çc][aã]o)(?:\s+objetiva[s]?)?\s*(?:marcada[s]? para|prevista[s]? para|no dia|em)?\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i);
                if (pMatch) provaDate = pMatch[1];
            }
        }
        
        const nome = linkInfo.text;
        const uf = extractUF(nome) || extractUF(linkInfo.href) || 'Nacional';
        
        // Pegar o título da página e limpar lixo de SEO (Ex: "Concurso IBGE: novo edital...")
        let tituloOriginal = $('title').text().split('|')[0].trim() || $('h1').first().text().trim() || nome;
        // Pega apenas a primeira parte antes do dois-pontos ou hífen, que normalmente é o nome real do concurso
        let titulo = tituloOriginal.split(/[:|\-]/)[0].trim();
        
        // Se ficou muito curto (ex: "Concurso"), tenta usar o nome original do link que as vezes é melhor
        if (titulo.length < 10) {
            titulo = nome.split(/[:|\-]/)[0].trim();
        }
        
        return {
            id: `est-${Buffer.from(linkInfo.href).toString('base64').substring(0, 12)}`,
            nome: titulo.substring(0, 80),
            orgao: nome.replace('Concurso ', '').replace('Processo seletivo ', ''),
            area: categorizarArea(nome + ' ' + titulo + ' ' + bodyText.substring(0, 500)),
            cargo: 'Diversos (ver edital)',
            situacao: situacao,
            vagas: vagas,
            salario: salario,
            inscricao: inscricao,
            prova: provaDate,
            banca: banca,
            local: uf,
            escolaridade: escolaridade,
            link: linkInfo.href,
            descricao: titulo,
            fonte: 'Estratégia Concursos'
        };
    } catch (e) {
        // Timeout ou erro, retornar dados mínimos
        return {
            id: `est-min-${Math.random().toString(36).substring(7)}`,
            nome: linkInfo.text,
            orgao: linkInfo.text.replace('Concurso ', ''),
            area: categorizarArea(linkInfo.text),
            cargo: 'Consultar',
            situacao: 'Sem previsão',
            vagas: 'Consultar',
            salario: 'Consultar',
            inscricao: '-',
            prova: '-',
            banca: '-',
            local: extractUF(linkInfo.text) || 'Brasil',
            escolaridade: 'Consultar',
            link: linkInfo.href,
            descricao: linkInfo.text,
            fonte: 'Estratégia Concursos'
        };
    }
}

async function scrapeAllEstrategia() {
    console.log('⏳ Raspando Estratégia Concursos...');
    const links = await scrapeEstrategiaIndex();
    
    // Limitar a 40 para não sobrecarregar e ser rápido
    const linksToScrape = links.slice(0, 40);
    
    // Processar em lotes de 5 para não ser bloqueado
    const concursos = [];
    for (let i = 0; i < linksToScrape.length; i += 5) {
        const batch = linksToScrape.slice(i, i + 5);
        const results = await Promise.all(batch.map(l => scrapeEstrategiaDetail(l)));
        concursos.push(...results);
        // Mini pausa entre lotes
        if (i + 5 < linksToScrape.length) {
            await new Promise(r => setTimeout(r, 300));
        }
    }
    
    console.log(`✅ Estratégia Concursos: ${concursos.length} editais com detalhes`);
    return concursos;
}

// ============================================================
// RASPADOR 3: GRAN CURSOS
// ============================================================
async function scrapeAllGranCursos() {
    console.log('⏳ Raspando Gran Cursos...');
    const url = 'https://blog.grancursosonline.com.br/concursos-abertos/';
    try {
        const response = await axios.get(url, { headers });
        const $ = cheerio.load(response.data);
        const concursos = [];
        let count = 0;
        
        $('a').each((i, el) => {
            const text = $(el).text().trim();
            const href = $(el).attr('href') || '';
            // Pega links que pareçam ser de concursos e limita
            if (href.includes('blog.grancursosonline.com.br/concurso-') && text.length > 10 && text.length < 100 && count < 30) {
                // Tenta extrair a uf da URL ou do Texto
                const uf = extractUF(text) || extractUF(href) || 'Nacional';
                
                // Remove lixo comum
                let nome = text.replace(/Concurso /i, '').replace(/Processo Seletivo /i, '');
                
                concursos.push({
                    id: `gran-${Buffer.from(href).toString('base64').substring(0, 12)}`,
                    nome: nome,
                    orgao: nome.substring(0, 40),
                    area: categorizarArea(nome),
                    cargo: 'Diversos',
                    situacao: 'Inscrições abertas', // Assumindo baseados na página "concursos-abertos"
                    vagas: 'Consultar',
                    salario: 'Consultar',
                    inscricao: 'Ver site',
                    prova: 'Ver site',
                    banca: 'Consultar',
                    local: uf,
                    escolaridade: 'Consultar',
                    link: href,
                    descricao: nome,
                    fonte: 'Gran Cursos'
                });
                count++;
            }
        });
        
        // Remove duplicatas por link
        const unique = concursos.filter((v,i,a)=>a.findIndex(t=>(t.link === v.link))===i);
        console.log(`✅ Gran Cursos: ${unique.length} editais mapeados`);
        return unique;
    } catch (error) {
        console.error('❌ Erro no Gran Cursos:', error.message);
        return [];
    }
}

// ============================================================
// API ROUTES
// ============================================================
app.get('/api/concursos', async (req, res) => {
    const agora = new Date();
    if (cacheConcursos.length > 0 && lastFetch && (agora - lastFetch < 30 * 60 * 1000)) {
        console.log('📦 Cache válido, retornando...');
        return res.json(cacheConcursos);
    }

    console.log('🔄 Buscando dados em tempo real...');
    try {
        const [dadosPCI, dadosEstrategia, dadosGranCursos] = await Promise.all([
            scrapeAllPCI(),
            scrapeAllEstrategia(),
            scrapeAllGranCursos()
        ]);

        const todosConcursos = [...dadosPCI, ...dadosEstrategia, ...dadosGranCursos];
        
        if (todosConcursos.length > 0) {
            cacheConcursos = todosConcursos;
            lastFetch = new Date();
        }

        console.log(`📊 Total final: ${todosConcursos.length} concursos`);
        res.json(todosConcursos);
    } catch (error) {
        console.error('Erro na rota:', error);
        res.status(500).json({ error: 'Erro ao buscar concursos' });
    }
});

app.get('/api/edital', async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) return res.status(400).json({ error: 'URL obrigatória' });

    try {
        if (targetUrl.includes('pciconcursos.com.br/noticias')) {
            const { data } = await axios.get(targetUrl, { headers });
            const $ = cheerio.load(data);
            let pdfLink = null;
            
            $('a').each((i, el) => {
                const text = $(el).text().toLowerCase();
                const href = $(el).attr('href');
                if (href && (text.includes('edital') || href.includes('.pdf')) && !href.includes('apostila')) {
                    pdfLink = href;
                    return false;
                }
            });

            if (pdfLink) {
                if (!pdfLink.startsWith('http')) pdfLink = 'https://www.pciconcursos.com.br' + pdfLink;
                return res.json({ pdf: pdfLink });
            }
            return res.json({ pdf: null, fallback: targetUrl });
        }
        return res.json({ pdf: null, fallback: targetUrl });
    } catch (e) {
        console.error('Erro edital:', e.message);
        res.status(500).json({ error: 'Erro ao extrair edital' });
    }
});

// ============================================================
// START (Local or Vercel Export)
// ============================================================
if (process.env.VERCEL) {
    // Vercel Serverless Function export
    module.exports = app;
} else {
    // Servidor Local Tradicional
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`🚀 Servidor ConcursoBrasil rodando localmente na porta ${PORT}`);
        console.log(`👉 API: http://localhost:${PORT}/api/concursos`);
        console.log(`📄 Edital: http://localhost:${PORT}/api/edital?url=...`);
        
        // Auto-refresh do cache a cada 30 minutos (Apenas local)
        setInterval(async () => {
            console.log('🔄 [Auto-refresh] Atualizando cache de concursos em background...');
            try {
                const [dadosPCI, dadosEstrategia, dadosGranCursos] = await Promise.all([
                    scrapeAllPCI(),
                    scrapeAllEstrategia(),
                    scrapeAllGranCursos()
                ]);
                const todosConcursos = [...dadosPCI, ...dadosEstrategia, ...dadosGranCursos];
                if (todosConcursos.length > 0) {
                    cacheConcursos = todosConcursos;
                    lastFetch = new Date();
                    console.log(`✅ [Auto-refresh] Sucesso. Total: ${todosConcursos.length} concursos`);
                }
            } catch (err) {
                console.error('❌ [Auto-refresh] Erro:', err.message);
            }
        }, 30 * 60 * 1000);
    });
}
