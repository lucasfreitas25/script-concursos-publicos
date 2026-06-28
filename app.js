// ==========================================
// Variáveis Globais
// ==========================================
let concursos = [];
const areasDisponiveis = [
    { nome: "Direito e Legislativo", icon: "⚖️" },
    { nome: "Tecnologia da Informação", icon: "💻" },
    { nome: "Segurança Pública", icon: "🛡️" },
    { nome: "Saúde", icon: "🏥" },
    { nome: "Educação", icon: "📚" },
    { nome: "Administração", icon: "📊" },
    { nome: "Contabilidade e Fiscal", icon: "📈" },
    { nome: "Engenharia", icon: "🔧" },
    { nome: "Serviço Social", icon: "🤝" },
    { nome: "Psicologia", icon: "🧠" },
    { nome: "Militar", icon: "🎖️" },
    { nome: "Bancária", icon: "🏦" },
    { nome: "Geral", icon: "📌" }
];

// ==========================================
// Particles Background Animation
// ==========================================
function createParticles() {
    const container = document.getElementById('bgParticles');
    for (let i = 0; i < 20; i++) {
        const p = document.createElement('div');
        p.classList.add('particle');
        const size = Math.random() * 8 + 4 + 'px';
        const colors = ['#3b82f6', '#8b5cf6', '#06b6d4'];
        const color = colors[Math.floor(Math.random() * colors.length)];
        p.style.width = size;
        p.style.height = size;
        p.style.left = Math.random() * 100 + 'vw';
        p.style.background = color;
        p.style.animationDuration = Math.random() * 20 + 10 + 's';
        p.style.animationDelay = Math.random() * 20 + 's';
        p.style.boxShadow = `0 0 10px ${color}`;
        container.appendChild(p);
    }
}

// ==========================================
// Fetch Data from API
// ==========================================
async function fetchConcursos() {
    const resultsGrid = document.getElementById('resultsGrid');
    const noResults = document.getElementById('noResults');
    const resultsHeader = document.getElementById('resultsHeader');
    const loadingState = document.getElementById('loadingState');

    resultsHeader.style.display = 'none';
    resultsGrid.style.display = 'none';
    noResults.style.display = 'none';
    loadingState.style.display = 'block';

    try {
        const response = await fetch('/api/concursos');
        if (!response.ok) throw new Error('Erro na API');

        concursos = await response.json();
        loadingState.style.display = 'none';

        // Atualizar stats com dados reais
        const statNumbers = document.querySelectorAll('.stat-number');
        statNumbers[0].setAttribute('data-count', concursos.filter(c => c.situacao === 'Inscrições abertas').length);

        let totalVagas = 0;
        concursos.forEach(c => {
            const num = parseInt(String(c.vagas).replace(/\./g, ''));
            if (!isNaN(num)) totalVagas += num;
        });
        statNumbers[1].setAttribute('data-count', totalVagas);

        // Contar estados únicos
        const ufs = new Set(concursos.map(c => c.local));
        statNumbers[2].setAttribute('data-count', ufs.size);

        // Contar áreas
        const areas = new Set(concursos.map(c => c.area));
        statNumbers[3].setAttribute('data-count', areas.size);

        animateStats();
        renderAreas();
        updateResults();
    } catch (error) {
        console.error(error);
        loadingState.style.display = 'none';
        noResults.style.display = 'block';
        noResults.innerHTML = `
            <div style="font-size: 40px; margin-bottom: 20px; color: #f43f5e;">❌</div>
            <h3>Erro ao conectar</h3>
            <p>Certifique-se de que o servidor está rodando: <code>node server.js</code></p>
        `;
    }
}

// ==========================================
// Header Scroll
// ==========================================
window.addEventListener('scroll', () => {
    const header = document.getElementById('header');
    header.classList.toggle('scrolled', window.scrollY > 20);
});

// ==========================================
// Stats Counter Animation
// ==========================================
function animateStats() {
    document.querySelectorAll('.stat-number').forEach(stat => {
        const target = parseInt(stat.getAttribute('data-count'));
        if (isNaN(target)) return;
        let current = 0;
        const step = target / (2000 / 16);
        const update = () => {
            current += step;
            if (current < target) {
                stat.innerText = Math.ceil(current).toLocaleString('pt-BR');
                requestAnimationFrame(update);
            } else {
                stat.innerText = target.toLocaleString('pt-BR');
            }
        };
        new IntersectionObserver((entries, obs) => {
            if (entries[0].isIntersecting) { update(); obs.disconnect(); }
        }).observe(stat);
    });
}

// ==========================================
// Parser Helpers
// ==========================================
function parseSalario(s) {
    if (!s || s.includes('Consultar') || s === '-') return 0;
    // Pega o maior valor se houver faixa (ex: "R$ 4.000 a R$ 6.000")
    const matches = s.match(/[\d\.,]+/g);
    if (!matches) return 0;
    return Math.max(...matches.map(m => parseFloat(m.replace(/\./g, '').replace(',', '.')) || 0));
}

function parseVagas(v) {
    if (!v || v === 'CR' || v === 'Consultar') return 0;
    return parseInt(String(v).replace(/\./g, '')) || 0;
}

// ==========================================
// BUSCA REFINADA — Matching inteligente
// ==========================================
function matchesConcurso(concurso, term) {
    if (!term) return true;

    // Super-dicionário de sinônimos para buscas abrangentes
    const areaAliases = {
        'ti': 'tecnologia da informação',
        'info': 'tecnologia da informação',
        'informatica': 'tecnologia da informação',
        'desenvolvedor': 'tecnologia da informação',
        'sistema': 'tecnologia da informação',
        'sistemas': 'tecnologia da informação',
        'software': 'tecnologia da informação',
        'programador': 'tecnologia da informação',
        'dados': 'tecnologia da informação',
        'computacao': 'tecnologia da informação',

        'policia': 'segurança pública',
        'policial': 'segurança pública',
        'bombeiro': 'segurança pública',
        'seguranca': 'segurança pública',
        'guarda': 'segurança pública',
        'delegado': 'segurança pública',

        'fiscal': 'contabilidade e fiscal',
        'auditor': 'contabilidade e fiscal',
        'contador': 'contabilidade e fiscal',
        'receita': 'contabilidade e fiscal',

        'tribunal': 'direito e legislativo',
        'justica': 'direito e legislativo',
        'juiz': 'direito e legislativo',
        'advogado': 'direito e legislativo',
        'procurador': 'direito e legislativo',

        'bancario': 'bancária',
        'banco': 'bancária',
        'caixa': 'bancária',

        'social': 'serviço social',
        'assistente social': 'serviço social',

        'exercito': 'militar',
        'marinha': 'militar',
        'aeronautica': 'militar',
        'forcas armadas': 'militar',

        'medico': 'saúde',
        'medicina': 'saúde',
        'enfermeiro': 'saúde',
        'enfermagem': 'saúde',
        'dentista': 'saúde',

        'professor': 'educação',
        'ensino': 'educação',
        'escola': 'educação',
        'pedagogo': 'educação',

        'engenheiro': 'engenharia',
        'arquiteto': 'engenharia'
    };

    const lowerTerm = term.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    let matchesAliasOrArea = false;
    const areasConcurso = Array.isArray(concurso.area) ? concurso.area : [concurso.area];
    const areasConcursoLower = areasConcurso.map(a => a.toLowerCase());

    if (areaAliases[lowerTerm]) {
        matchesAliasOrArea = areasConcursoLower.includes(areaAliases[lowerTerm]);
    }

    const areaMatch = areasDisponiveis.find(a => a.nome.toLowerCase() === lowerTerm);
    if (areaMatch) {
        matchesAliasOrArea = matchesAliasOrArea || areasConcurso.includes(areaMatch.nome);
    }

    if (matchesAliasOrArea) return true;

    // Senão, busca textual em campos relevantes (nome, orgao, cargo, area)
    const normalize = (str) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    const campos = [
        normalize(concurso.nome || ''),
        normalize(concurso.orgao || ''),
        normalize(concurso.cargo || ''),
        normalize(areasConcurso.join(' ') || ''),
        normalize(concurso.local || ''),
        normalize(concurso.banca || ''),
        normalize(concurso.descricao || '')
    ];

    // Busca por cada palavra do termo (para buscar "polícia federal" encontrar "Polícia Federal")
    const words = lowerTerm.split(/\s+/).filter(w => w.length > 1);
    return words.every(word => campos.some(campo => campo.includes(word)));
}

// ==========================================
// Situação Badge Rendering
// ==========================================
function getSituacaoBadge(situacao) {
    switch (situacao) {
        case 'Inscrições abertas':
            return '<span class="card-status aberto">Inscrições Abertas</span>';
        case 'Edital em breve':
            return '<span class="card-status previsto">Edital em Breve</span>';
        case 'Inscrições encerradas':
            return '<span class="card-status encerrado">Encerradas</span>';
        default:
            return '<span class="card-status sem-previsao">Sem Previsão</span>';
    }
}

// ==========================================
// Card Rendering (Multi-Áreas)
// ==========================================
function renderConcursoCard(concurso) {
    const badgeFonte = `<span style="font-size:10px; background:rgba(255,255,255,0.08); padding:2px 8px; border-radius:10px; margin-left:auto; color:#94a3b8;">${concurso.fonte}</span>`;

    // Renderizar tags de áreas
    const areasList = Array.isArray(concurso.area) ? concurso.area : [concurso.area];
    const areasHtml = areasList.map(a => `<span class="area-badge" onclick="event.stopPropagation(); searchByArea('${a}')" title="Filtrar por ${a}">${a}</span>`).join('');

    // Formatar vagas
    const displayVagas = concurso.vagas === 'CR' ? 'CR (Reserva)' :
        (concurso.vagas === 'Consultar' ? 'Consultar' : `<strong>${concurso.vagas}</strong> vagas`);

    // Simplificar escolaridade para caber no card
    let nivel = concurso.escolaridade || 'A definir';
    if (nivel.toLowerCase().includes('superior') && nivel.toLowerCase().includes('médio')) nivel = 'Médio e Superior';
    else if (nivel.toLowerCase().includes('superior')) nivel = 'Nível Superior';
    else if (nivel.toLowerCase().includes('médio')) nivel = 'Nível Médio';
    else if (nivel.toLowerCase().includes('fundamental')) nivel = 'Nível Fundamental';
    else if (nivel.toLowerCase().includes('todos')) nivel = 'Vários Níveis';

    return `
        <div class="concurso-card" onclick="openModal('${concurso.id}')">
            <div class="card-top-bar ${concurso.situacao === 'Inscrições abertas' ? 'aberto' : concurso.situacao === 'Edital em breve' ? 'previsto' : concurso.situacao === 'Inscrições encerradas' ? 'encerrado' : 'sem-previsao'}"></div>
            <div class="card-body">
                <div class="card-header">
                    <div class="card-orgao">
                        ${areasHtml}
                    </div>
                    ${getSituacaoBadge(concurso.situacao)}
                </div>
                <h3 class="card-title">${concurso.nome}</h3>
                
                <div class="card-details">
                    <div class="card-detail">
                        <span class="card-detail-icon">🏢</span>
                        <span class="card-detail-value">${concurso.orgao}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-icon">📍</span>
                        <span class="card-detail-value">${concurso.local}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-icon">💰</span>
                        <span class="card-detail-value card-salary">${concurso.salario}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-icon">📝</span>
                        <span class="card-detail-value">Banca: ${concurso.banca && concurso.banca !== '-' ? concurso.banca : 'A definir'}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-icon">📅</span>
                        <span class="card-detail-value">Prova: ${concurso.prova || 'A definir'}</span>
                    </div>
                    <div class="card-detail">
                        <span class="card-detail-icon">🎓</span>
                        <span class="card-detail-value">${nivel}</span>
                    </div>
                </div>

                <div class="card-footer">
                    <div class="card-vagas">
                        ${displayVagas}
                    </div>
                    <span class="card-link">Ver Detalhes →</span>
                </div>
            </div>
        </div>
    `;
}

function renderAreas() {
    const areasGrid = document.getElementById('areasGrid');
    areasGrid.innerHTML = areasDisponiveis.map(area => {
        // Conta se a área está dentro do array de áreas do concurso
        const count = concursos.filter(c => {
            if (Array.isArray(c.area)) return c.area.includes(area.nome);
            return c.area === area.nome;
        }).length;

        return `
            <div class="area-card" onclick="searchByArea('${area.nome}')">
                <span class="area-icon">${area.icon}</span>
                <div class="area-name">${area.nome}</div>
                <div class="area-count">${count} concurso${count !== 1 ? 's' : ''}</div>
            </div>
        `;
    }).join('');
}

// ==========================================
// Search & Filter Logic & Pagination
// ==========================================
let currentSearchTerm = '';
let currentFilter = 'todos';
let currentRegiao = 'todos';
let currentUF = 'todos';
let currentSort = 'default';
let currentPage = 1;
const PAGE_SIZE = 15;

const regioesMap = {
    'Norte': ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'],
    'Nordeste': ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'],
    'Centro-Oeste': ['DF', 'GO', 'MT', 'MS'],
    'Sudeste': ['ES', 'MG', 'RJ', 'SP'],
    'Sul': ['PR', 'RS', 'SC']
};

function performSearch(term) {
    currentSearchTerm = term.trim();
    currentPage = 1;
    document.getElementById('searchInput').value = term;
    document.getElementById('suggestions').classList.remove('active');
    updateResults();
    document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function searchByArea(areaName) {
    performSearch(areaName);
}

function setFilter(filter) {
    currentFilter = filter;
    currentPage = 1;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
    });
    updateResults();
}

function updateResults() {
    const resultsGrid = document.getElementById('resultsGrid');
    const resultsHeader = document.getElementById('resultsHeader');
    const noResults = document.getElementById('noResults');
    const resultsTitle = document.getElementById('resultsTitle');
    const paginationContainer = document.getElementById('paginationContainer');

    let filtered = concursos.filter(c => {
        const textMatch = matchesConcurso(c, currentSearchTerm);
        const situacaoMatch = currentFilter === 'todos' || c.situacao === currentFilter;


        let regiaoMatch = true;
        if (currentRegiao !== 'todos') {
            const ufsDaRegiao = regioesMap[currentRegiao];
            regiaoMatch = ufsDaRegiao.some(uf => c.local.includes(uf));
        }


        const ufMatch = currentUF === 'todos' || c.local.includes(currentUF);

        return textMatch && situacaoMatch && regiaoMatch && ufMatch;
    });

    if (currentSort === 'salario-desc') {
        filtered.sort((a, b) => parseSalario(b.salario) - parseSalario(a.salario));
    } else if (currentSort === 'salario-asc') {
        filtered.sort((a, b) => parseSalario(a.salario) - parseSalario(b.salario));
    } else if (currentSort === 'vagas-desc') {
        filtered.sort((a, b) => parseVagas(b.vagas) - parseVagas(a.vagas));
    }

    resultsTitle.innerHTML = currentSearchTerm
        ? `Resultados para <span class="gradient-text">"${currentSearchTerm}"</span> <span style="font-size:14px; color:#64748b;">(${filtered.length})</span>`
        : `Todos os <span class="gradient-text">Concursos</span> <span style="font-size:14px; color:#64748b;">(${filtered.length})</span>`;

    resultsHeader.style.display = 'flex';

    if (filtered.length > 0) {
        resultsGrid.style.display = 'grid';
        noResults.style.display = 'none';


        const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
        if (currentPage > totalPages) currentPage = totalPages;

        const start = (currentPage - 1) * PAGE_SIZE;
        const pageItems = filtered.slice(start, start + PAGE_SIZE);

        resultsGrid.innerHTML = pageItems.map(c => renderConcursoCard(c)).join('');

        renderPagination(totalPages);
        paginationContainer.style.display = totalPages > 1 ? 'flex' : 'none';
    } else {
        resultsGrid.style.display = 'none';
        paginationContainer.style.display = 'none';
        noResults.style.display = 'block';
        noResults.innerHTML = `
            <span class="no-results-icon">😕</span>
            <h3>Nenhum concurso encontrado</h3>
            <p>Tente mudar os filtros de Estado, Região, Situação ou Palavra-chave.</p>
        `;
    }
}

function renderPagination(totalPages) {
    const container = document.getElementById('paginationContainer');
    let html = '';

    html += `<button class="page-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="changePage(${currentPage - 1})">←</button>`;

    for (let i = 1; i <= totalPages; i++) {

        if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
            html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
        } else if (i === currentPage - 3 || i === currentPage + 3) {
            html += `<span style="color:var(--text-muted);">...</span>`;
        }
    }

    html += `<button class="page-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="changePage(${currentPage + 1})">→</button>`;

    container.innerHTML = html;
}

function changePage(page) {
    currentPage = page;
    updateResults();
    document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ==========================================
// Auto-suggestions
// ==========================================
function setupSearchAutocomplete() {
    const input = document.getElementById('searchInput');
    const box = document.getElementById('suggestions');

    input.addEventListener('input', () => {
        const val = input.value.toLowerCase();
        if (val.length < 2) { box.classList.remove('active'); return; }

        const matches = areasDisponiveis.filter(a => a.nome.toLowerCase().includes(val));
        if (matches.length > 0) {
            box.innerHTML = matches.map(area => {
                const count = concursos.filter(c => {
                    if (Array.isArray(c.area)) return c.area.includes(area.nome);
                    return c.area === area.nome;
                }).length;
                return `
                    <div class="suggestion-item" onclick="performSearch('${area.nome}')">
                        <span class="suggestion-icon">${area.icon}</span>
                        <span>${area.nome}</span>
                        <span class="suggestion-count">${count}</span>
                    </div>
                `;
            }).join('');
            box.classList.add('active');
        } else {
            box.classList.remove('active');
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) box.classList.remove('active');
    });
}

// ==========================================
// Modal — Informação Completa do Concurso
// ==========================================
function openModal(id) {
    const c = concursos.find(x => String(x.id) === String(id));
    if (!c) return;

    const modalOverlay = document.getElementById('modalOverlay');
    const modalContent = document.getElementById('modalContent');

    const situacaoClass = c.situacao === 'Inscrições abertas' ? 'aberto' : c.situacao === 'Edital em breve' ? 'previsto' : c.situacao === 'Inscrições encerradas' ? 'encerrado' : 'sem-previsao';
    const areasText = Array.isArray(c.area) ? c.area.join(', ') : c.area;

    modalContent.innerHTML = `
        <div class="modal-top-bar ${situacaoClass}"></div>
        <div class="modal-orgao">${c.orgao} <span style="font-size:12px; font-weight:normal; color:#64748b; margin-left:8px;">(${c.fonte})</span></div>
        <h2 class="modal-title">${c.nome}</h2>
        <div class="modal-area">Área(s): ${areasText}</div>
        
        <div class="modal-info-grid">
            <div class="modal-info-item">
                <span class="modal-info-label">Situação</span>
                <span class="modal-info-value">${c.situacao}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Remuneração</span>
                <span class="modal-info-value salary">${c.salario}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Vagas</span>
                <span class="modal-info-value">${c.vagas}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Local / UF</span>
                <span class="modal-info-value">${c.local}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Inscrição</span>
                <span class="modal-info-value">${c.inscricao}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Data da Prova</span>
                <span class="modal-info-value">${c.prova}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Banca Organizadora</span>
                <span class="modal-info-value">${c.banca && c.banca !== '-' ? c.banca : 'A definir'}</span>
            </div>
            <div class="modal-info-item">
                <span class="modal-info-label">Escolaridade</span>
                <span class="modal-info-value">${c.escolaridade}</span>
            </div>
            <div class="modal-info-item" style="grid-column: 1 / -1;">
                <span class="modal-info-label">Cargo(s)</span>
                <span class="modal-info-value">${c.cargo}</span>
            </div>
        </div>

        <div class="modal-description">${c.descricao}</div>

        <div class="modal-actions">
            <button id="btnEdital" class="modal-btn modal-btn-primary" onclick="fetchEdital('${c.link}')">📄 Acessar Edital / Link Oficial</button>
            <button class="modal-btn modal-btn-secondary" onclick="closeModal()">Fechar</button>
        </div>
    `;

    modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

async function fetchEdital(url) {
    const btn = document.getElementById('btnEdital');
    btn.innerHTML = '⏳ Buscando PDF do Edital...';
    btn.disabled = true;

    try {
        const response = await fetch(`/api/edital?url=${encodeURIComponent(url)}`);
        const data = await response.json();

        if (data.pdf) {
            window.open(data.pdf, '_blank');
            btn.innerHTML = '✅ PDF aberto! Clique para reabrir';
        } else {
            window.open(data.fallback || url, '_blank');
            btn.innerHTML = '📄 Aberto na página da notícia';
        }
    } catch (e) {
        window.open(url, '_blank');
        btn.innerHTML = '📄 Aberto na página da notícia';
    } finally {
        btn.disabled = false;
    }
}

function closeModal() {
    document.getElementById('modalOverlay').classList.remove('active');
    document.body.style.overflow = '';
}

// ==========================================
// Initialization
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    createParticles();
    setupSearchAutocomplete();
    fetchConcursos();

    document.getElementById('searchBtn').addEventListener('click', () => {
        performSearch(document.getElementById('searchInput').value);
    });

    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch(e.target.value);
    });

    document.querySelectorAll('.popular-tags .tag').forEach(tag => {
        tag.addEventListener('click', (e) => {
            performSearch(e.target.getAttribute('data-area'));
        });
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            setFilter(e.target.getAttribute('data-filter'));
        });
    });

    document.getElementById('regiaoFilter').addEventListener('change', (e) => {
        currentRegiao = e.target.value;
        currentPage = 1;
        updateResults();
    });

    document.getElementById('ufFilter').addEventListener('change', (e) => {
        currentUF = e.target.value;
        currentPage = 1;
        updateResults();
    });

    document.getElementById('sortFilter').addEventListener('change', (e) => {
        currentSort = e.target.value;
        currentPage = 1;
        updateResults();
    });

    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('modalOverlay').addEventListener('click', (e) => {
        if (e.target.id === 'modalOverlay') closeModal();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
});
