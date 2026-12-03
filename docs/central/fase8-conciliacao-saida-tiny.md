# Fase 8 · Conciliação e saída do Tiny

**Objetivo:** validar o fechamento de janeiro de 2027, rodar Central e Tiny em paralelo em fevereiro e decidir a virada antes de 15/03/2027. Este checklist não autoriza importação real, emissão fiscal, alteração de produção nem cancelamento do Tiny. Se houver bloqueio, o Tiny continua como referência operacional até nova decisão de Fábio.

## Preparar o fechamento e a recuperação

- [ ] Fixar competência (01–31/01/2027, horário de Brasília), data e hora de corte, empresa, contas, canais, depósitos e responsáveis. Separar operações ocorridas após o corte sem retroagir para forçar igualdade.
- [ ] Inventariar o que depende do Tiny: compras nacionais e importação, estoque, finanças, devoluções, emissão e integrações por canal. Definir quem responde por cada fluxo mantido em outro emissor.
- [ ] Gerar recortes comparáveis: cadastros/SKUs, lotes e movimentos, pedidos, XMLs, contas e parcelas, baixas, extratos e repasses. Guardar origem, período, data de extração e integridade dos arquivos. Dados e evidências em armazenamento privado, nunca no Git.
- [ ] Guardar backup autorizado e a versão de aplicação/schema correspondente. Testar restauração isolada com login, contagens, saldos de controle e amostras. Registrar o último ponto recuperável e tempo de recuperação. Backup sem restauração testada não aprova a virada.
- [ ] Ensaiar retorno: responsável, prazo, como preservar operações do intervalo sem regravá-las e como reativar apenas os fluxos afetados. Não restaurar sobre produção automaticamente. Preservar documentos e registros fiscais.

## Ensaio técnico local antes da conciliação

- [ ] Separe dois bancos locais: **ensaio descartável** para o esquema e **cópia restaurada isolada** para leitura. Confirme host e nome dos dois por um canal privado. Não aponte nenhum comando para produção, nem para o único backup.
- [ ] Com `ENSAIO_DB_URL` apontando **só** para o banco descartável, rode `bash scripts/central/ensaio-sql-local.sh`. O script apaga e recria o esquema `public`; não o use no banco restaurado. Guarde o commit ensaiado, a aplicação dos SQLs nas duas rodadas e a confirmação de diff vazio do Prisma. Esse diff não substitui os testes das restrições SQL.
- [ ] Com `CONFERIR_DB_URL` apontando para a cópia restaurada local, execute `TZ=America/Sao_Paulo npx tsx scripts/central/conferir-numeros.ts --ate 2027-01-31 --dias 30 --saida /caminho/privado/conferencia-jan.json`. Compare as evidências com os mesmos parâmetros, fuso e recorte. O JSON contém resultados da base, então não deve ser versionado nem colocado em logs compartilhados. Essa rotina cobre KPIs gravados, receita por canal, Curva ABC e CMV dos pedidos ML. O parâmetro de dias define a janela móvel da Curva ABC, não a competência do fechamento. A rotina não substitui a conciliação por documento, PEPS, recebíveis ou estoque físico.
- [ ] Guarde evidências do ensaio fictício separadas do aceite operacional. Testes e restauração simulada não autorizam a virada.

## Conciliar por linha e comprovar os totais

Registro mínimo de exceção: **área | ID mascarado | origem | valor/quantidade Tiny | valor/quantidade Central | diferença | motivo comprovado | evidência privada | responsável | situação**. Não esconder diferenças em “outros” nem aceitar ajuste sem origem. Totais iguais, sozinhos, não descartam duplicidades.

| Área | Conferência |
| --- | --- |
| Compras e fiscal | Cruzar chave da NF-e, destinatário, data, itens, SKU/unidade, quantidades e totais. Separar nota ausente, não confirmada, cancelada, devolução, importação e nota própria. Verificar que reimportação não duplica a entrada. Rascunho não é documento autorizado. |
| Estoque e PEPS | Separar estoque próprio, Full e demais depósitos. Por SKU e depósito: abertura + entradas − saídas ± ajustes = fechamento. Confrontar contagem física e Tiny. Conferir conversão de unidade, vínculo NF-e↔movimento, custo de abertura, camadas de lote, ordem de consumo, devoluções, custo da saída e valor final. Documentar arredondamento e precisão do custo unitário, sem tolerância genérica. |
| Contas a pagar | Cruzar fornecedor, documento, parcelas, vencimento, principal, ajustes e status. Abertura + novos títulos − baixas/estornos ± ajustes = saldo. Separar baixa parcial, juros, descontos e baixa depois do corte. Não presumir vencimento, título nem baixa. |
| Recebíveis e bancos | Cruzar pedido, taxas, fretes, estornos, repasses e extratos por crédito/débito e data. Validar abertura, movimento e fechamento por conta; eliminar dupla contagem de transferências no consolidado. |
| Marketplaces e fiscal de saída | Conferir emissão no sistema autorizado e chaves importadas, devoluções/cancelamentos e prevenção de duplicatas. Validar cada fluxo crítico de ponta a ponta e listar canais ainda dependentes do Tiny. |

- [ ] Fazer um ciclo completo em paralelo. Comparar o fechamento de janeiro, acompanhar ocorrências em fevereiro, corrigir na origem e rodar novamente. Fazer a conciliação real com arquivos autorizados, sem usar exemplos fictícios como evidência operacional.
- [ ] Aprovar apenas sem diferença não explicada de quantidade, documento ou valor; sem XML pendente que altere o fechamento, duplicidade ou saldo sem origem. Diferença de apresentação exige bases conciliadas e evidência assinada. Agilize precisa conseguir reproduzir o fechamento sem pedido de correção.

## Aceites e decisão de virada

- [ ] Responsável operacional da Namave confirma contagem, lotes, documentos, contas, baixas e fluxos por canal.
- [ ] Responsável técnico confirma restauração, permissões, gravação única, monitoramento e plano de retorno.
- [ ] Agilize confirma o fechamento fornecido pela Central e documenta seu aceite.
- [ ] Fábio decide seguir, adiar ou voltar. Mudança de produção, desligamento e cancelamento são decisões separadas.
- [ ] Antes de desligar, com autorização, verificar cópia completa e retenção do Tiny, risco/prazo da renovação e qual sistema é o único responsável por cada lançamento. Monitorar a primeira semana útil e o primeiro fechamento sem Tiny.
- [ ] Se houver perda de dados ou divergência de estoque, fiscal ou financeira sem contorno seguro, congelar e seguir o retorno ensaiado. Reconciliar operações desde o corte sem apagar nem sobrescrever dados automaticamente.
