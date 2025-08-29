// Acessando dados do Google Sheets
let vendedores = [];
let vendas = [];

// Variável para armazenar o ID do vendedor atualmente selecionado no modal
let vendedorParaPagar = null;

// URL do seu Apps Script (fornecida por você)
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwaNvAkPIkzE31iTvehPq4tx3jY2ZKs0Db_qVoRsJ4HXnrPAHUJf9fjLEaabneMe9ym/exec'; 

// Funções para formatar e interagir com o DOM
const formatarMoeda = (valor) => {
    return `R$ ${parseFloat(valor).toFixed(2).replace('.', ',')}`;
};

const adicionarMascaraMoeda = (input) => {
    let value = input.value.replace(/\D/g, '');
    if (value.length === 0) {
        input.value = '';
        return;
    }
    value = value.replace(/(\d)(\d{2})$/, '$1,$2');
    value = value.replace(/(?=(\d{3})+(\D))\B/g, '.');
    input.value = 'R$ ' + value;
};

document.getElementById('vendaValorTotal').addEventListener('blur', (e) => adicionarMascaraMoeda(e.target));
document.getElementById('vendaValorComissao').addEventListener('blur', (e) => adicionarMascaraMoeda(e.target));
document.getElementById('valorEntrada').addEventListener('blur', (e) => adicionarMascaraMoeda(e.target));

const mostrarMensagem = (texto, tipo) => {
    const container = document.getElementById('messageContainer');
    const box = document.getElementById('messageBox');
    const textElement = document.getElementById('messageText');
    
    box.className = 'p-4 rounded-lg shadow-lg';
    if (tipo === 'sucesso') {
        box.classList.add('bg-green-100', 'text-green-800');
    } else if (tipo === 'erro') {
        box.classList.add('bg-red-100', 'text-red-800');
    }
    
    textElement.textContent = texto;
    container.classList.remove('opacity-0');
    container.classList.add('opacity-100');
    
    setTimeout(() => {
        container.classList.remove('opacity-100');
        container.classList.add('opacity-0');
    }, 5000);
};

const formatarNome = (input) => {
    let nome = input.value;
    nome = nome.toLowerCase().split(' ').map(word => {
        return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
    input.value = nome;
};

const formatarCEP = (input) => {
    let cep = input.value.replace(/\D/g, '');
    if (cep.length === 8) {
        input.value = cep.substring(0, 5) + '-' + cep.substring(5);
    }
};

const formatarTelefone = (input) => {
    let telefone = input.value.replace(/\D/g, '');
    if (telefone.length === 11) {
        input.value = `(${telefone.substring(0, 2)}) ${telefone.substring(2, 7)}-${telefone.substring(7)}`;
    } else if (telefone.length === 10) {
        input.value = `(${telefone.substring(0, 2)}) ${telefone.substring(2, 6)}-${telefone.substring(6)}`;
    }
};

document.getElementById('vendedorNome').addEventListener('blur', (e) => formatarNome(e.target));

document.getElementById('vendedorCep').addEventListener('blur', async (e) => {
    formatarCEP(e.target);
    const cep = e.target.value.replace(/\D/g, '');
    if (cep.length === 8) {
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const data = await response.json();
            if (!data.erro) {
                document.getElementById('vendedorRua').value = data.logradouro;
                document.getElementById('vendedorBairro').value = data.bairro;
                document.getElementById('vendedorCidade').value = data.localidade;
                mostrarMensagem('Endereço preenchido com sucesso!', 'sucesso');
            } else {
                mostrarMensagem('CEP não encontrado. Por favor, digite o endereço manualmente.', 'erro');
                document.getElementById('vendedorRua').value = '';
                document.getElementById('vendedorBairro').value = '';
                document.getElementById('vendedorCidade').value = '';
            }
        } catch (error) {
            mostrarMensagem('Ocorreu um erro ao buscar o CEP. Tente novamente.', 'erro');
            console.error('Erro na API ViaCEP:', error);
        }
    }
});

document.getElementById('vendedorTelefone').addEventListener('blur', (e) => formatarTelefone(e.target));

document.getElementById('vendedorForm').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        const form = e.target.form;
        const index = Array.prototype.indexOf.call(form, e.target);
        const nextElement = form.elements[index + 1];
        if (nextElement && nextElement.type !== 'submit') {
            nextElement.focus();
        }
    }
});

document.getElementById('tipoPagamento').addEventListener('change', (e) => {
    const entradaContainer = document.getElementById('entradaContainer');
    if (e.target.value === 'A Prazo com Entrada') {
        entradaContainer.style.display = 'block';
    } else {
        entradaContainer.style.display = 'none';
        document.getElementById('valorEntrada').value = '';
    }
});

// Funções de comunicação com o Google Sheets
const fetchVendedores = async () => {
    try {
        const response = await fetch(`${SCRIPT_URL}?sheet=Vendedores`);
        const data = await response.json();
        vendedores = data.map(v => ({
            id: v.Id,
            nome: v.Nome,
            telefone: v.Telefone,
            cep: v.CEP,
            rua: v.Rua,
            numero: v.Numero,
            bairro: v.Bairro,
            cidade: v.Cidade
        }));
        abastecerVendedores();
    } catch (error) {
        console.error('Erro ao buscar vendedores:', error);
    }
};

const fetchVendas = async () => {
    try {
        const response = await fetch(`${SCRIPT_URL}?sheet=Vendas`);
        const data = await response.json();
        vendas = data.map(v => ({
            id: v.Id,
            vendedorId: v.id_vendedor,
            descricao: v.Descricao,
            valorTotal: v.ValorTotal,
            valorComissao: v.ValorComissao,
            tipoPagamento: v.TipoPagamento,
            valorEntrada: v.ValorEntrada || null,
            comissaoPaga: v.ComissaoPaga || false
        }));
        renderDashboard();
    } catch (error) {
        console.error('Erro ao buscar vendas:', error);
    }
};

// Renderiza a dashboard
const renderDashboard = () => {
    const dashboardContent = document.getElementById('dashboardContent');
    dashboardContent.innerHTML = '';
    
    let totalGeralVendas = vendas.reduce((total, venda) => total + (venda.valorTotal || 0), 0);

    vendedores.forEach(vendedor => {
        const vendasVendedor = vendas.filter(v => v.vendedorId === vendedor.id);
        const comissaoPendente = vendasVendedor
            .filter(v => !v.comissaoPaga)
            .reduce((total, venda) => total + (venda.valorComissao || 0), 0);
            
        const comissaoPaga = vendasVendedor
            .filter(v => v.comissaoPaga)
            .reduce((total, venda) => total + (venda.valorComissao || 0), 0);

        const card = document.createElement('div');
        card.className = 'bg-white p-6 rounded-xl shadow-md';
        card.innerHTML = `
            <div class="mb-4">
                <h3 class="text-xl font-semibold text-gray-800">${vendedor.nome}</h3>
                <p class="text-gray-500">${vendedor.cidade || ''} - ${vendedor.bairro || ''}</p>
            </div>
            <div class="mb-4">
                <p class="text-lg font-medium text-gray-700">Comissão Pendente:</p>
                <p class="text-3xl font-bold text-red-500">${formatarMoeda(comissaoPendente)}</p>
                <p class="text-lg font-medium text-gray-700 mt-2">Comissão Paga:</p>
                <p class="text-xl font-bold text-green-500">${formatarMoeda(comissaoPaga)}</p>
            </div>
            <div class="flex space-x-2">
                ${comissaoPendente > 0 ? `<button onclick="abrirModal(${vendedor.id})" class="flex-1 bg-diamantelar-padrao-600 hover:bg-diamantelar-padrao-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Pagar Comissão</button>` : ''}
                <button onclick="removerVendedor(${vendedor.id})" class="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg transition-colors">Remover</button>
            </div>
        `;
        dashboardContent.appendChild(card);
    });
    
    document.getElementById('totalGeralVendas').textContent = formatarMoeda(totalGeralVendas);
};

// Lógica de Abastecimento dos Selects
const abastecerVendedores = () => {
    const select = document.getElementById('vendaVendedor');
    select.innerHTML = '<option value="">Selecione um vendedor</option>';
    vendedores.forEach(vendedor => {
        const option = document.createElement('option');
        option.value = vendedor.id;
        option.textContent = vendedor.nome;
        select.appendChild(option);
    });
};

// Lógica para remover um vendedor
const removerVendedor = async (vendedorId) => {
    if (confirm('Tem certeza que deseja remover este vendedor e todas as suas vendas? Esta ação é irreversível.')) {
        try {
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ type: 'removeVendedor', id: vendedorId })
            });

            const result = await response.json();
            if (result.status === 'success') {
                mostrarMensagem('Vendedor e suas vendas removidos com sucesso!', 'sucesso');
                await fetchVendedores();
                await fetchVendas();
            } else {
                mostrarMensagem('Erro ao remover vendedor. Verifique sua planilha.', 'erro');
            }
        } catch (error) {
            mostrarMensagem('Erro ao remover vendedor. Tente novamente.', 'erro');
            console.error('Erro na API Google Sheets:', error);
        }
    }
};

// Lógica de formulário
document.getElementById('vendedorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('vendedorNome').value;
    const telefone = document.getElementById('vendedorTelefone').value.replace(/\D/g, '');
    const cep = document.getElementById('vendedorCep').value;
    const rua = document.getElementById('vendedorRua').value;
    const numero = document.getElementById('vendedorNumero').value;
    const bairro = document.getElementById('vendedorBairro').value;
    const cidade = document.getElementById('vendedorCidade').value;
    
    try {
        const response = await fetch(SCRIPT_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                type: 'addVendedor',
                nome, telefone, cep, rua, numero, bairro, cidade
            })
        });

        const result = await response.json();
        if (result.status === 'success') {
            mostrarMensagem('Vendedor cadastrado com sucesso!', 'sucesso');
            document.getElementById('vendedorForm').reset();
            await fetchVendedores();
        } else {
            mostrarMensagem('Erro ao cadastrar vendedor. Verifique sua planilha.', 'erro');
        }
    } catch (error) {
        mostrarMensagem('Erro ao cadastrar vendedor. Tente novamente.', 'erro');
        console.error('Erro na API Google Sheets:', error);
    }
});

document.getElementById('vendaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const vendedorId = parseInt(document.getElementById('vendaVendedor').value);
    const descricao = document.getElementById('vendaDescricao').value;
    const valorTotal = parseFloat(document.getElementById('vendaValorTotal').value.replace('R$ ', '').replace(/\./g, '').replace(',', '.'));
    const valorComissao = parseFloat(document.getElementById('vendaValorComissao').value.replace('R$ ', '').replace(/\./g, '').replace(',', '.'));
    const tipoPagamento = document.getElementById('tipoPagamento').value;
    const valorEntrada = (tipoPagamento === 'A Prazo com Entrada') ? parseFloat(document.getElementById('valorEntrada').value.replace('R$ ', '').replace(/\./g, '').replace(',', '.')) : null;

    try {
        const response = await fetch(SCRIPT_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                type: 'addVenda',
                id_vendedor: vendedorId,
                descricao,
                valorTotal,
                valorComissao,
                tipoPagamento,
                valorEntrada
            })
        });

        const result = await response.json();
        if (result.status === 'success') {
            mostrarMensagem('Venda registrada com sucesso!', 'sucesso');
            document.getElementById('vendaForm').reset();
            await fetchVendas();
        } else {
            mostrarMensagem('Erro ao registrar venda. Verifique sua planilha.', 'erro');
        }
    } catch (error) {
        mostrarMensagem('Erro ao registrar venda. Tente novamente.', 'erro');
        console.error('Erro na API Google Sheets:', error);
    }
});

// Lógica de navegação
const navBtns = document.querySelectorAll('.nav-btn');
const pages = document.querySelectorAll('.page');

navBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
        const page = btn.getAttribute('data-page');
        navBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        pages.forEach(p => p.classList.remove('active'));
        document.getElementById(page).classList.add('active');
        if (page === 'dashboard') {
            await fetchVendedores();
            await fetchVendas();
        }
        if (page === 'add-venda') {
            await fetchVendedores();
        }
    });
});

// Lógica do modal e geração de PDF
const abrirModal = (vendedorId) => {
    vendedorParaPagar = vendedorId;
    const vendedor = vendedores.find(v => v.id === vendedorId);
    document.getElementById('nomeVendedorModal').textContent = vendedor.nome;
    
    renderizarVendasPendentes();

    document.getElementById('comissaoModal').style.display = 'flex';
};

const fecharModal = () => {
    document.getElementById('comissaoModal').style.display = 'none';
};

const atualizarTotalPagar = () => {
    const checkboxes = document.querySelectorAll('#vendasPendentesContainer input[type="checkbox"]:checked');
    let total = 0;
    checkboxes.forEach(checkbox => {
        const vendaId = parseInt(checkbox.value);
        const venda = vendas.find(v => v.id === vendaId);
        if (venda) {
            total += venda.valorComissao;
        }
    });
    document.getElementById('totalComissaoPagar').textContent = formatarMoeda(total);
};

const renderizarVendasPendentes = () => {
    const container = document.getElementById('vendasPendentesContainer');
    container.innerHTML = '';
    
    const vendasPendentes = vendas.filter(v => v.vendedorId === vendedorParaPagar && !v.comissaoPaga);
    
    if (vendasPendentes.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500">Nenhuma comissão pendente.</p>';
        document.getElementById('totalComissaoPagar').textContent = formatarMoeda(0);
        return;
    }

    vendasPendentes.forEach(venda => {
        const div = document.createElement('label');
        div.className = 'venda-item cursor-pointer hover:bg-gray-50 transition-colors';
        div.innerHTML = `
            <input type="checkbox" value="${venda.id}" onchange="atualizarTotalPagar()" class="form-checkbox text-diamantelar-padrao-600 rounded">
            <div class="flex-1">
                <p class="font-medium text-gray-800">Venda #${venda.id} - ${venda.tipoPagamento}</p>
                <p class="text-sm text-gray-600">${venda.descricao}</p>
                <p class="text-sm font-bold text-diamantelar-padrao-600">${formatarMoeda(venda.valorComissao)}</p>
            </div>
        `;
        container.appendChild(div);
    });

    atualizarTotalPagar();
};

const gerarReciboEPagar = async () => {
    const formaPagamento = document.getElementById('formaPagamentoSelect').value;
    const checkboxes = document.querySelectorAll('#vendasPendentesContainer input[type="checkbox"]:checked');
    
    if (checkboxes.length === 0) {
        fecharModal();
        mostrarMensagem('Nenhuma comissão selecionada para pagamento.', 'erro');
        return;
    }
    
    const vendasDoRecibo = Array.from(checkboxes).map(checkbox => {
        const vendaId = parseInt(checkbox.value);
        return vendas.find(v => v.id === vendaId);
    });

    const vendedor = vendedores.find(v => v.id === vendedorParaPagar);
    const comissaoTotalPaga = vendasDoRecibo.reduce((total, venda) => total + (venda.valorComissao || 0), 0);

    // Lógica para gerar o PDF
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    let y = 20;

    doc.setFontSize(20);
    doc.text("Recibo de Pagamento de Comissão", 105, y, null, null, "center");
    y += 10;
    doc.setFontSize(14);
    doc.text(`Vendedor: ${vendedor.nome}`, 105, y, null, null, "center");
    y += 20;

    doc.setFontSize(12);
    doc.text("Detalhes das Vendas:", 10, y);
    y += 10;
    doc.setDrawColor(0);
    doc.line(10, y, 200, y);
    y += 5;
    
    vendasDoRecibo.forEach((venda) => {
        doc.text(`Venda #${venda.id}`, 15, y);
        y += 7;
        doc.text(`Descrição: ${venda.descricao}`, 15, y);
        y += 7;
        doc.text(`Valor da Comissão: ${formatarMoeda(venda.valorComissao)}`, 15, y);
        y += 7;
        if (venda.tipoPagamento === 'A Prazo com Entrada' && venda.valorEntrada) {
            doc.text(`Entrada: ${formatarMoeda(venda.valorEntrada)}`, 15, y);
            y += 7;
        }
        doc.text(`Tipo de Pagamento: ${venda.tipoPagamento}`, 15, y);
        y += 10;
    });

    doc.line(10, y, 200, y);
    y += 5;

    doc.setFontSize(14);
    doc.text(`Total da Comissão Paga: ${formatarMoeda(comissaoTotalPaga)}`, 10, y);
    y += 10;
    doc.text(`Forma de Pagamento: ${formaPagamento}`, 10, y);
    y += 20;

    doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 10, y);

    doc.save(`recibo_${vendedor.nome.replace(/ /g, '_')}_comissao.pdf`);

    // Atualiza o status das vendas para "paga" e salva no localStorage
    vendas.forEach(venda => {
        if (vendasDoRecibo.some(vp => vp.id === venda.id)) {
            venda.comissaoPaga = true;
        }
    });

    salvarDados();
    
    fecharModal();
    mostrarMensagem('Recibo gerado e comissão marcada como paga!', 'sucesso');
    
    setTimeout(renderDashboard, 1500);
};

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
    await fetchVendedores();
    await fetchVendas();
});