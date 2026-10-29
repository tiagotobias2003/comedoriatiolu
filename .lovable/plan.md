# Modo offline: balcão e cozinha

## Limite importante
Sem internet, um aparelho não consegue enviar pedidos para outro aparelho, porque hoje eles se comunicam pela internet. Para o caixa e a cozinha conversarem sem internet seria preciso um servidor físico na loja (um computador ligado no Wi‑Fi). Isso foge do que um site consegue fazer.

O plano abaixo resolve a queda de internet **sem servidor na loja**:

## O que vai funcionar sem internet
1. **O sistema abre normalmente** no celular Android e no computador, mesmo sem conexão. Isso vale no site publicado. Na pré-visualização do editor não funciona.
2. **Vender no balcão:** o caixa monta a venda, recebe o pagamento, vê o troco e confirma. A venda fica guardada no aparelho com um número provisório, por exemplo "OFF-3".
3. **Imprimir a comanda na hora** pelo RawBT, com a marca "OFFLINE". Essa comanda impressa vai para a cozinha em papel e substitui o painel enquanto a internet estiver fora.
4. **Painel da cozinha:** mostra os últimos pedidos carregados e um aviso "Sem internet: use as comandas impressas". Os botões de andamento ficam guardados e são enviados depois.
5. **Faixa de aviso** no topo: "Sem internet: X vendas aguardando envio".
6. **Envio automático quando a internet voltar:** cada venda é enviada uma única vez, sem duplicar. O servidor confere preços e pagamentos, recebe o número oficial e baixa o estoque. Se algum item mudou de preço ou ficou indisponível, a venda aparece numa lista "Revisar" para o operador.

## O que não funciona sem internet
- Pedidos online do cardápio e do delivery, porque o cliente também precisa de internet.
- Abrir ou fechar o caixa, e entrar com login pela primeira vez. É preciso ter entrado antes da queda.
- Relatórios e estoque atualizados.

## Detalhes técnicos
- Página que funciona offline (PWA) com `vite-plugin-pwa` (generateSW, NetworkFirst para as páginas, CacheFirst para os arquivos), com registro que nunca roda no preview nem dentro do editor.
- O cardápio do PDV e os últimos pedidos da cozinha ficam guardados no IndexedDB.
- Fila de vendas no IndexedDB, cada uma com um `client_sale_id` (UUID). Uma nova coluna única `orders.client_sale_id` garante que a mesma venda não seja gravada duas vezes. `createCounterSale` passa a aceitar esse identificador e o horário offline.
- Sincronização ao voltar a conexão (evento `online`) e a cada 30 s, com teste para a regra de não duplicar.
