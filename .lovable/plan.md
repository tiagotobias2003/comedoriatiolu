# PDV de balcão e caixa por operador

## Objetivo
Transformar a área da equipe em uma operação real de balcão, com venda rápida, pagamento dividido e caixa individual por operador.

## O que será construído
- Substituir os números e pedidos demonstrativos do painel por dados reais do dia.
- Criar uma tela de PDV para montar pratos e lanches usando o mesmo cardápio, opções e extras já cadastrados.
- Permitir venda sem dados obrigatórios do cliente, com nome e telefone opcionais.
- Permitir dividir o pagamento entre dinheiro, Pix, débito, crédito e carteira digital, validando que a soma cubra o total.
- Criar abertura de caixa individual por operador, com saldo inicial e impedimento de duas sessões abertas para a mesma pessoa.
- Criar suprimentos e sangrias, sempre com valor, motivo, horário e operador registrados.
- Criar fechamento cego: o operador informa primeiro o dinheiro contado e só depois vê o esperado, a diferença e o resumo por forma de pagamento.
- Vincular cada venda de balcão à sessão de caixa aberta e manter o valor praticado em cada item para preservar o histórico.
- Exibir no painel o faturamento, quantidade de pedidos, ticket médio, caixa atual e pedidos recentes reais.

## Regras de acesso e segurança
- Admin, gerente e operador podem usar o PDV e o próprio caixa.
- Cada operador visualiza e movimenta somente sua sessão; admin e gerente podem consultar todas.
- Permissões serão validadas no servidor e no banco, nunca no navegador.
- Vendas e lançamentos financeiros serão gravados de forma consistente; falhas não deixarão registros parciais.

## Estrutura da área da equipe
- A navegação principal passará a abrir áreas funcionais: **Balcão**, **Pedidos**, **Caixa** e **Cardápio**.
- **Balcão**: catálogo pesquisável, montagem, carrinho e recebimento.
- **Pedidos**: fila existente com atualização de status.
- **Caixa**: abertura, saldo, suprimento, sangria e fechamento.
- **Cardápio**: ferramentas atuais de textos, fotos, preços, opções, extras e bairros.

## Detalhes técnicos
- Novos registros para sessões de caixa, movimentações e pagamentos, com concessões explícitas e regras de acesso por usuário.
- Ampliação dos pedidos para identificar origem de balcão, operador e sessão de caixa, mantendo compatibilidade com pedidos online.
- Funções protegidas calcularão preços e totais novamente no servidor.
- A interface reutilizará os componentes e tokens visuais atuais, em português e adaptada para computador e celular.

## Validação
- Testar abertura de caixa, venda com pagamento único e dividido, sangria, suprimento e fechamento cego.
- Confirmar bloqueios: venda sem caixa aberto, pagamento incompleto, segunda abertura e movimentação em caixa alheio.
- Conferir painel e histórico após cada operação em computador e celular.
