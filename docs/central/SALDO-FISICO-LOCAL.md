# Saldo físico por depósito

- Em Estoque → Locais de estoque → Saldo físico por local, escolha o produto.
- O dono do espaço informa a contagem inicial uma vez para cada par produto/local, inclusive zero. “Ainda não contado” não significa zero.
- Uma transferência exige contagem nos dois locais ativos, locais diferentes, quantidade inteira positiva e saldo suficiente na origem. O histórico guarda origem, destino, quem registrou, horário de Brasília e referência opcional. A soma física não muda com a transferência.
- Cadastro por local é separado do estoque contábil. Não cria movimento geral, não escreve lotes do PEPS, não altera o estoque do marketplace e não está ligado às vendas. Não use os dois totais de forma intercambiável.
- O acesso é limitado ao espaço de trabalho; as duas referências de local e a referência de produto têm chave composta no banco. Registrar é exclusivo do dono. Uma retransmissão idêntica do mesmo pedido não duplica o movimento. Requisições concorrentes não podem gastar o mesmo saldo.
- **Ajuste por recontagem:** informe o total encontrado e a justificativa. A prévia mostra o saldo anterior e a diferença. O servidor recusa o ajuste se a posição mudou; recarregue e confira. Se não houver diferença, nenhum evento é gravado. Se houver, o histórico guarda antes, depois, diferença, motivo, referência, responsável e horário. A composição de kits e as baixas vinculadas a locais continuam independentes.
- Esta revisão é posterior ao PR #4. Não foi publicada e não autoriza execução de SQL em produção.
- Validação local: 376 testes, TypeScript, build e 23 SQLs duas vezes em PostgreSQL descartável, sem diferença de schema. No navegador a 360 px, contagens de 10 e 0, tentativa de transferir 11 bloqueada e transferência de 4 com saldo final 6 + 4. Histórico, referências e máscara conferidos.

- Recontagem validada: 379 testes em 66 arquivos, TypeScript, build, duas aplicações de 24 SQLs com diff vazio, e Chromium 360 px com fluxo 10 → 7 → 0, nenhuma diferença sem gravação e modo privacidade.
