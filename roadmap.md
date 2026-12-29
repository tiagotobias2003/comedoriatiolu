# Roadmap
- [x] Horário diário dos pedidos online: 10h30–22h30 de Maceió, timer e bloqueio na finalização — limites de abertura/fechamento testados e pedido real validado
- [x] Sinalizar no Balcão clientes cadastrados nas promoções por QR Code — cadastro público e sinalização por nome/WhatsApp testados no navegador
- [x] Imagem editável da promoção exibida junto ao cadastro do QR Code — envio, edição, exibição pública e remoção testados no navegador
- [x] Códigos promocionais: QR, situação Ativa/Encerrada, cadastro simples e acessos vinculados à aba Clientes — criação, edição, cadastro, acesso e bloqueio de promoção encerrada testados; QR público depende da publicação
- [x] Edição de dados de colaboradores e clientes dentro da Administração — validada com conta de administrador
- [ ] Administração exclusiva: unidades por bairro, aprovação e perfis de colaboradores
- [x] Conta opcional com contato e histórico; opção de unidade retirada do pedido — o sistema resolve a unidade (mesa ou unidade ativa) e o pedido real #0037 foi criado sem escolha do cliente
- [ ] Acessos por função e lista de entregas protegida

- [x] Ordenar cardápio: café regional, lanches, salgados, bebidas e sobremesas
- [x] Calcular troco automaticamente pelos pagamentos e exigir conferência antes de finalizar; venda dividida validada com registro líquido no caixa

- [x] Calculadora de troco na venda atual integrada à finalização; indicadores do dashboard iguais aos da cozinha; venda dividida e registro líquido no caixa validados

- [x] Etapa 1: identidade visual, acesso, perfis e painel inicial
- [x] Página inicial pública com cardápio virtual e acesso discreto da equipe
- [x] Cardápio sertanejo com montagem de pratos, carrinho e checkout para retirada/delivery
- [x] Pedidos online, preços e disponibilidade na área da equipe; cadastro e edição de bairros, taxas, ordem e disponibilidade validados com administrador
- [x] Fotos reais e descrições editáveis para cada item do cardápio
- [x] Escolha direta dos pratos e extras editáveis para os lanches
- [x] Cardápio inicia por guarnições e proteínas com fotos; café regional em montagem livre por opção
- [x] Etapa 2: PDV de balcão e abertura/fechamento de caixa
- [x] Etapa 3: estoque, fichas técnicas, CMV e precificação
- [ ] Etapa 4: relatórios e exportação
- [x] Relatórios Diário, Semanal, Mensal e Personalizado no Caixa e nas Entregas; resumo de entregas restrito a pedidos delivery — validado com dados reais de novembro e período personalizado
- [x] Transferir seleção e finalização para o carrinho; adicionar Salgados, Bebidas e Sobremesas com cadastro pela equipe; pedido real conferido e cancelado
- [ ] Validar cadastro das novas categorias com conta de administrador/gerente — conta disponível tem apenas acesso de operador
- [x] Acompanhamento público de pedidos com link seguro, consulta manual e atualização automática
- [x] Painel da cozinha: todos os canais, ordem de chegada e avanço de atendimento; fluxo de balcão até conclusão validado
- [x] Indicadores da cozinha: média até Pronto, menor espera dentro do prazo, maior espera e atrasos após 15 minutos; atualização validada com pedido real de teste
- [x] Modo sem internet: sistema abre offline (site publicado), vendas de balcão guardadas com comanda OFFLINE e envio automático sem duplicar; cozinha mostra últimos pedidos — não testado com internet desligada no site publicado
- [x] Botão "Confirmar pedido" no assistente: abre a conferência de pagamento do operador e permite desfazer os itens do assistente — validado no navegador com pedido de teste
- [x] Balcão: painel "Venda atual" movido para logo abaixo do Assistente de pedidos, com o cardápio depois — conferido no navegador
- [x] Extras dos lanches no cardápio público: seção listada com foto e preço, escolha do lanche e inclusão no carrinho — validado no navegador; seção oculta quando não há lanche ativo
- [x] Balcão: "Clientes nas promoções" reduzido à busca por nome, WhatsApp ou código da promoção — lista permanente retirada e busca por código validada no navegador

- [ ] Promoções: edição de limite, validade, código e desconto; cupons individuais e resgate único
- [ ] Desconto automático no carrinho e comprovante térmico com valores líquidos
- [ ] Verificar promoções, carrinho, resgate e impressão
- [x] Cupons nos dados de Acessos e consulta protegida “Meus códigos promocionais” no carrinho — consulta, aplicação e rejeição de código inválido verificadas no navegador; 87 testes passaram
- [x] Recuperação de cupom esquecido com nome e WhatsApp, conferência humana no Balcão e liberação sem mensagens automáticas — solicitação, ausência de código na resposta pública, confirmação do operador e cópia testadas no navegador; 88 testes passaram
- [x] WhatsApp com ícone oficial flutuante no cardápio e compacto no carrinho; horário e cabeçalho do carrinho reduzidos — rolagem, abertura do contato e finalização conferidas no celular
- [x] Convênio no Balcão com colaborador aprovado, consumo individual em Administração/Colaboradores, baixa manual e recibo A4 — cadastro, venda, extrato, impressão e desconto testados no navegador; 93 testes passaram
- [x] Inserir colaborador: senha forte e unidade ativa validadas com mensagens claras; listas do Balcão e do Convênio atualizadas após o cadastro

- [x] Aba Pedidos: dados completos, todos os estados, períodos e impressão PDF A4 — diário, semanal, mensal, personalizado, cancelados, persistência dos filtros e PDF de 5 páginas conferidos no navegador; 94 testes passaram.
