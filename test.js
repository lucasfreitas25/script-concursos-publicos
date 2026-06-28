const axios = require('axios');
const cheerio = require('cheerio');
const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };

async function testCNB() {
    try {
        const res = await axios.get('https://concursosnobrasil.com/concursos/', { headers });
        const $ = cheerio.load(res.data);
        
        let count = 0;
        // The contests are usually in <tbody> or inside a list
        $('table tbody tr').each((i, el) => {
            const cells = $(el).find('td');
            if (cells.length >= 4 && count < 20) {
                const linkTag = $(cells[0]).find('a');
                const orgao = linkTag.text().trim();
                const link = linkTag.attr('href');
                const vagas = $(cells[1]).text().trim();
                const salario = $(cells[2]).text().trim();
                const escolaridade = $(cells[3]).text().trim();
                
                if (orgao) {
                    console.log(`Orgao: ${orgao} | Vagas: ${vagas} | Salário: ${salario} | Escolaridade: ${escolaridade}`);
                    count++;
                }
            }
        });
        
    } catch (e) {
        console.log('CNB Error:', e.message);
    }
}
testCNB();
