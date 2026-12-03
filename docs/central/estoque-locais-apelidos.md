# Locais de estoque e apelidos de SKU

## Locais de estoque

Abra **Produtos e SKUs → Locais de estoque**. O cadastro distingue **Estoque
próprio**, **Full** e **Outro local**. Apenas o dono do workspace consegue
cadastrar, desativar e reativar os locais. Desativar mantém o cadastro.

Nesta rodada, o local é só um cadastro. Nenhum saldo, movimento, lote ou PEPS
existente recebe local automaticamente. Separar saldos exige uma regra de
atribuição, conferência do saldo inicial e homologação antes de qualquer
movimentação. Não trate a ausência de saldos por local como saldo zero.

## Apelidos de SKU por canal

Abra **Baixas por CSV → Apelidos de SKU**. Só o dono do workspace consegue
cadastrar ou remover vínculos. O apelido é exato, diferencia maiúsculas e
minúsculas e só vale para o canal cadastrado. O vínculo aponta para um produto
ativo com SKU interno único na hora do cadastro.

A prévia tenta primeiro o SKU interno exato. SKU interno duplicado continua
bloqueado. Só quando o SKU interno não é encontrado, a prévia pode sugerir
um SKU interno do mesmo workspace e canal. O alias **não autoriza baixa**:
corrija o arquivo com o SKU interno e gere outra prévia. Baixas registradas,
Full, pedidos inelegíveis, PEPS e kits não mudam.

Os dois cadastros dependem dos SQLs aditivos da fase 3. Sem as tabelas, a
interface informa a indisponibilidade e o fluxo antigo permanece ativo.
