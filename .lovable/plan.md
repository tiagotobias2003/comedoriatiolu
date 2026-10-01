# Acompanhamento público de pedidos

## Objetivo
Permitir que o cliente acompanhe, pelo cardápio virtual e sem login, a evolução do pedido até a retirada ou entrega.

## Experiência do cliente
- Após confirmar a compra, mostrar o botão **Acompanhar pedido** junto ao número e valor.
- Salvar o acesso neste aparelho para o cliente reencontrar o pedido ao voltar ao cardápio.
- Incluir no cabeçalho um acesso discreto **Acompanhar pedido**.
- Permitir duas formas de entrada:
  - pedido salvo neste aparelho ou link seguro recebido após a compra;
  - consulta manual com número do pedido e últimos 4 dígitos do telefone.
- Criar uma página pública de acompanhamento com:
  - número, horário, retirada ou delivery e valor total;
  - resumo dos itens, sem exibir nome, telefone ou endereço;
  - linha de evolução: Recebido, Confirmado, Em preparo, Pronto, Saiu para entrega e Concluído;
  - estado de cancelamento claramente destacado;
  - atualização automática periódica e indicação do último horário de atualização.
- Adaptar a sequência: pedidos de retirada não mostram “Saiu para entrega”.

## Operação da equipe
- Manter os estados atuais e garantir que, ao alterar o pedido na área da equipe, a nova etapa apareça automaticamente para o cliente.
- Exibir controles de avanço de status na lista operacional de pedidos, com as opções adequadas para retirada e delivery.

## Segurança e dados
- Criar um código aleatório exclusivo de acompanhamento, separado do número sequencial do pedido.
- Pedidos existentes também receberão um código para poderem ser acompanhados.
- A consulta pública retorna somente os dados necessários ao acompanhamento e nunca nome, telefone completo ou endereço.
- A consulta manual valida número e os quatro últimos dígitos do telefone antes de liberar o link seguro.

## Detalhes técnicos
- Alterar a tabela de pedidos para guardar um token UUID único de acompanhamento.
- Adicionar funções públicas validadas para localizar e consultar o andamento, com respostas reduzidas e sem dados pessoais.
- Criar a rota pública `/acompanhar/$token` com metadados próprios.
- Persistir apenas os tokens recentes no armazenamento local do navegador, após a página carregar.
- Atualizar o acompanhamento em intervalo curto usando a infraestrutura de consultas já existente.

## Validação
- Criar um pedido pelo cardápio e abrir o acompanhamento pelo botão de confirmação.
- Reabrir pelo acesso salvo no cabeçalho.
- Consultar manualmente com número e telefone; rejeitar dados incorretos.
- Alterar o status na área da equipe e confirmar que a página pública atualiza sozinha.
- Conferir retirada, delivery, cancelamento, computador e celular.
