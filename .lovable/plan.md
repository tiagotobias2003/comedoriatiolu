# Painel da cozinha em ordem de atendimento

## Objetivo
Criar na área da equipe um painel operacional da cozinha com todos os pedidos de balcão, retirada e delivery, organizados do mais antigo para o mais recente.

## Implementação
- Adicionar a aba **Cozinha** na navegação principal da área da equipe.
- Exibir somente pedidos ativos, em cartões legíveis com número, canal, horário, tempo de espera, itens, escolhas, extras e observações.
- Ordenar pela chegada, destacando o próximo pedido e sinalizando pedidos com espera maior.
- Permitir avançar cada pedido por **Recebido → Confirmado → Em preparo → Pronto → Concluído**; delivery mantém **Saiu para entrega** após ficar pronto.
- Permitir cancelar um pedido com confirmação para evitar toques acidentais.
- Atualizar o painel automaticamente e oferecer atualização manual.
- Fazer novas vendas de balcão entrarem na fila da cozinha, mantendo pagamento e caixa registrados no momento da venda.
- Manter permissões e mudanças de status validadas no servidor para toda a equipe autenticada.

## Validação
- Conferir a ordem cronológica e os detalhes de montagem dos itens.
- Testar avanço de status, cancelamento e atualização automática.
- Validar o painel em computador e celular, sem erros visuais ou de execução.
